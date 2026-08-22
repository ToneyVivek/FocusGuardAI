/**
 * Alert State Management Service for Extension
 * Manages alert cooldowns and state persistence using chrome.storage.local
 * Ensures alerts don't spam and survive service worker restarts
 */

import { storageService } from './storage';
import { logger } from '../utils/logger';
import { ALERT_CONFIG } from '../config';

export interface AlertState {
  distractionAlert: {
    lastTriggered: number | null; // timestamp
    cooldownMs: number;
  };
  breakReminder: {
    lastTriggered: number | null; // timestamp
    cooldownMs: number;
  };
  longInactivity: {
    lastTriggered: number | null; // timestamp
    cooldownMs: number;
    isActive: boolean; // Currently in long idle state
    idleStartTime: number | null; // When idle started
  };
}

const STORAGE_KEY = 'focusguard_alert_state';

const DEFAULT_STATE: AlertState = {
  distractionAlert: {
    lastTriggered: null,
    cooldownMs: ALERT_CONFIG.distractionCooldownMs,
  },
  breakReminder: {
    lastTriggered: null,
    cooldownMs: ALERT_CONFIG.breakCooldownMs,
  },
  longInactivity: {
    lastTriggered: null,
    cooldownMs: 0, // No cooldown - trigger once when threshold crossed
    isActive: false,
    idleStartTime: null,
  },
};

/**
 * Alert State Service
 */
class AlertStateService {
  /**
   * Get alert state from chrome.storage.local
   */
  async getState(): Promise<AlertState> {
    try {
      const stored = await storageService.get<AlertState>(STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_STATE, ...stored };
      }
    } catch (error) {
      logger.error('[ALERT STATE] Failed to load alert state', error);
    }
    return { ...DEFAULT_STATE };
  }

  /**
   * Save alert state to chrome.storage.local
   */
  async saveState(state: AlertState): Promise<void> {
    try {
      await storageService.set(STORAGE_KEY, state);
    } catch (error) {
      logger.error('[ALERT STATE] Failed to save alert state', error);
    }
  }

  /**
   * Check if distraction alert can trigger (60 min cooldown)
   */
  async canTriggerDistractionAlert(): Promise<boolean> {
    const state = await this.getState();
    if (!state.distractionAlert.lastTriggered) return true;
    
    const now = Date.now();
    const timeSinceLast = now - state.distractionAlert.lastTriggered;
    return timeSinceLast >= state.distractionAlert.cooldownMs;
  }

  /**
   * Mark distraction alert as triggered
   */
  async triggerDistractionAlert(): Promise<void> {
    const state = await this.getState();
    state.distractionAlert.lastTriggered = Date.now();
    await this.saveState(state);
  }

  /**
   * Check if break reminder can trigger (30 min cooldown)
   */
  async canTriggerBreakReminder(): Promise<boolean> {
    const state = await this.getState();
    if (!state.breakReminder.lastTriggered) return true;
    
    const now = Date.now();
    const timeSinceLast = now - state.breakReminder.lastTriggered;
    return timeSinceLast >= state.breakReminder.cooldownMs;
  }

  /**
   * Mark break reminder as triggered
   */
  async triggerBreakReminder(): Promise<void> {
    const state = await this.getState();
    state.breakReminder.lastTriggered = Date.now();
    await this.saveState(state);
  }

  /**
   * Check if long inactivity alert can trigger (once when threshold crossed)
   */
  async canTriggerLongInactivity(): Promise<boolean> {
    const state = await this.getState();
    // Only trigger if not already in active idle state
    return !state.longInactivity.isActive;
  }

  /**
   * Mark long inactivity as started
   */
  async startLongInactivity(): Promise<void> {
    const state = await this.getState();
    state.longInactivity.isActive = true;
    state.longInactivity.idleStartTime = Date.now();
    state.longInactivity.lastTriggered = Date.now();
    await this.saveState(state);
  }

  /**
   * Mark long inactivity as ended (when activity resumes)
   */
  async endLongInactivity(): Promise<void> {
    const state = await this.getState();
    state.longInactivity.isActive = false;
    state.longInactivity.idleStartTime = null;
    await this.saveState(state);
  }

  /**
   * Get current long inactivity duration if active
   */
  async getLongInactivityDuration(): Promise<number | null> {
    const state = await this.getState();
    if (!state.longInactivity.isActive || !state.longInactivity.idleStartTime) {
      return null;
    }
    return Date.now() - state.longInactivity.idleStartTime;
  }

  /**
   * Reset all alert state (for testing or manual reset)
   */
  async resetState(): Promise<void> {
    try {
      await storageService.remove(STORAGE_KEY);
    } catch (error) {
      logger.error('[ALERT STATE] Failed to reset alert state', error);
    }
  }
}

/**
 * Singleton alert state service instance
 */
export const alertStateService = new AlertStateService();
