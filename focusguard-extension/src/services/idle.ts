/**
 * Idle Detection Service for FocusGuard Extension
 * Manages idle state tracking using Chrome Idle API
 */

import { logger } from '../utils/logger';
import { idleQueueService } from './idleQueue';
import { storageService } from './storage';
import { IDLE_CONFIG, ALERT_CONFIG } from '../config';
import { alertStateService } from './alertStateService';
import { sessionService } from './session';
import { syncService } from './sync';
import { STORAGE_KEYS } from '../constants';
import type { IdleSession, CurrentIdleState } from '../types/idle';
import type { User } from '../types/auth';

/**
 * Idle Service
 */
class IdleService {
  private currentState: CurrentIdleState = {
    idleId: null,
    state: 'active',
    startTime: null,
  };

  private idleDetectionInterval: number | null = null;

  /**
   * Get user context from storage
   * Uses cached user data for offline-first behavior
   */
  private async getUserContext(): Promise<{ userId: number | null; organizationId: number | null }> {
    try {
      const user = await storageService.get<User>(STORAGE_KEYS.USER_DATA);
      if (user) {
        return {
          userId: user.id,
          organizationId: user.organization?.id ?? null,
        };
      }
      logger.warn('[IDLE SERVICE] No cached user data available, using null values');
      return { userId: null, organizationId: null };
    } catch (error) {
      logger.warn('[IDLE SERVICE] Failed to get user context, using null values', error);
      return { userId: null, organizationId: null };
    }
  }

  /**
   * Generate unique idle session ID
   */
  private generateIdleId(): string {
    return `idle-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Calculate duration metrics
   */
  private calculateDuration(startTime: number, endTime: number): {
    durationMs: number;
    durationSeconds: number;
    durationMinutes: number;
  } {
    const durationMs = endTime - startTime;
    const durationSeconds = Math.floor(durationMs / 1000);
    const durationMinutes = Math.floor(durationSeconds / 60);

    return { durationMs, durationSeconds, durationMinutes };
  }

  /**
   * Start idle period
   */
  private async startIdlePeriod(): Promise<void> {
    try {
      // Check if already idle
      if (this.currentState.state === 'idle' && this.currentState.idleId) {
        return;
      }

      // End active browsing session if exists
      await sessionService.endSession('user_idle');

      // Start idle tracking
      const idleId = this.generateIdleId();
      const startTime = Date.now();

      this.currentState = {
        idleId,
        state: 'idle',
        startTime,
      };

      logger.info('[IDLE] Idle started');

      // Persist idleStartTime to alertStateService for service worker restart resilience
      const alertState = await alertStateService.getState();
      alertState.longInactivity.idleStartTime = startTime;
      await alertStateService.saveState(alertState);

      // Schedule one-shot alarm for long inactivity
      chrome.alarms.create('focusguard-long-inactivity', {
        delayInMinutes: ALERT_CONFIG.longInactivityMinutes,
      });
    } catch (error) {
      logger.error('[IDLE SERVICE] Failed to start idle period', error);
    }
  }

  /**
   * End idle period
   */
  private async endIdlePeriod(): Promise<void> {
    try {
      if (!this.currentState.idleId || !this.currentState.startTime) {
        return;
      }

      const endTime = Date.now();
      const { durationMs, durationSeconds, durationMinutes } = this.calculateDuration(
        this.currentState.startTime,
        endTime
      );

      // Validate idle duration against minimum threshold
      if (durationSeconds < IDLE_CONFIG.MIN_DURATION_SECONDS) {
        logger.warn(
          `[IDLE] Idle session discarded (<${IDLE_CONFIG.MIN_DURATION_SECONDS}s)`
        );

        // Clear current idle state without saving
        this.currentState = {
          idleId: null,
          state: 'active',
          startTime: null,
        };

        // Resume browsing session with current active tab
        await this.resumeBrowsingSession();
        return;
      }

      const { userId, organizationId } = await this.getUserContext();

      const completedIdleSession: IdleSession = {
        idleId: this.currentState.idleId,
        userId,
        organizationId,
        startTime: this.currentState.startTime,
        endTime,
        durationMs,
        durationSeconds,
        durationMinutes,
        uploaded: false,
      };

      // Save completed idle session to queue
      await idleQueueService.addIdleSession(completedIdleSession);

      // Trigger debounced sync after idle session completion
      syncService.triggerSync();

      // Clear current idle state
      this.currentState = {
        idleId: null,
        state: 'active',
        startTime: null,
      };

      logger.info('[IDLE] Idle ended');

      // Clear long inactivity alarm if user becomes active
      chrome.alarms.clear('focusguard-long-inactivity');

      // Resume browsing session with current active tab
      await this.resumeBrowsingSession();
    } catch (error) {
      logger.error('[IDLE SERVICE] Failed to end idle period', error);
    }
  }

  /**
   * Resume browsing session after idle period
   */
  private async resumeBrowsingSession(): Promise<void> {
    try {
      // Get the current active tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (tab && tab.url && tab.id) {
        await sessionService.startSession(tab.id, tab.windowId ?? null, tab.url, tab.title ?? null);
      }
    } catch (error) {
      logger.error('[IDLE SERVICE] Failed to resume browsing session', error);
    }
  }

  /**
   * Check if media is playing in active tab
   * This prevents false idle detection when watching videos
   */
  private async isMediaPlayingInActiveTab(): Promise<boolean> {
    try {
      // Query the active tab
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      
      if (!activeTab || !activeTab.id) {
        return false;
      }

      // Send message to content script to check media state
      const response = await chrome.tabs.sendMessage(activeTab.id, {
        type: 'CHECK_MEDIA_STATE',
      }).catch(() => null);

      return response?.isPlaying || false;
    } catch (error) {
      logger.warn('[IDLE SERVICE] Failed to check media state', error);
      return false;
    }
  }

  /**
   * Handle idle state change from Chrome Idle API
   */
  private async handleIdleStateChange(newState: chrome.idle.IdleState): Promise<void> {
    try {
      if (newState === 'idle' || newState === 'locked') {
        // User became idle or locked - check if media is playing before starting idle period
        if (this.currentState.state === 'active') {
          const mediaPlaying = await this.isMediaPlayingInActiveTab();
          
          if (mediaPlaying) {
            logger.info('[IDLE SERVICE] Media playing in active tab, preventing idle detection');
            // Don't start idle period if media is playing
            return;
          }
          
          await this.startIdlePeriod();
        }
        this.currentState.state = newState as 'idle' | 'locked';
      } else if (newState === 'active') {
        // User became active - end idle period
        if (this.currentState.state !== 'active') {
          await this.endIdlePeriod();
        }
        this.currentState.state = 'active';
      }
    } catch (error) {
      logger.error('[IDLE SERVICE] Failed to handle idle state change', error);
    }
  }

  /**
   * Start idle detection
   */
  startIdleDetection(): void {
    if (this.idleDetectionInterval !== null) {
      return;
    }

    // Defensive check: Ensure chrome.idle API is available
    if (!chrome.idle) {
      logger.warn('[IDLE SERVICE] chrome.idle API is not available. Idle detection will be skipped.');
      return;
    }
    
    // Set up Chrome Idle API listener
    chrome.idle.setDetectionInterval(IDLE_CONFIG.THRESHOLD_SECONDS);
    
    chrome.idle.onStateChanged.addListener((newState: string) => {
      this.handleIdleStateChange(newState as chrome.idle.IdleState).catch(error => {
        logger.error('[IDLE SERVICE] Error in idle state change handler', error);
      });
    });
  }

  /**
   * Stop idle detection
   */
  stopIdleDetection(): void {
    if (this.idleDetectionInterval !== null) {
      clearInterval(this.idleDetectionInterval);
      this.idleDetectionInterval = null;
    }

    // Note: Chrome Idle API listeners are automatically removed on service worker restart
    // No need to manually remove the listener
  }

  /**
   * Get current idle state
   */
  getCurrentState(): CurrentIdleState {
    return this.currentState;
  }

  /**
   * End all idle sessions on browser shutdown
   */
  async endAllIdleSessions(): Promise<void> {
    if (this.currentState.state !== 'active' && this.currentState.idleId) {
      await this.endIdlePeriod();
    }
  }
}

/**
 * Singleton idle service instance
 */
export const idleService = new IdleService();
