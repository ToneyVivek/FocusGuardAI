/**
 * Background service worker for FocusGuard Extension
 * Handles extension lifecycle events and browser activity tracking
 */

import { logger } from '../utils/logger';
import { sessionService } from '../services/session';
import { idleService } from '../services/idle';
import { idleQueueService } from '../services/idleQueue';
import { syncService } from '../services/sync';
import { alertEngine } from '../services/alertEngine';
import { notificationService } from '../services/notificationService';
import { alertStateService } from '../services/alertStateService';
import { initializeMessageBridge } from './messageBridge';
import { registerTabListeners } from './tabListeners';
import { registerWindowListeners } from './windowListeners';
import { registerLifecycleListeners, handleExtensionStartup, handleBrowserShutdown } from './lifecycleListeners';
import { ALERT_CONFIG } from '../config';

/**
 * Handle media activity message from content script
 */
async function handleMediaActivityMessage(message: any, sender: chrome.runtime.MessageSender): Promise<void> {
  try {
    if (message.type !== 'MEDIA_ACTIVITY') {
      return;
    }

    const isPlaying = message.isPlaying;
    const tabId = sender.tab?.id;

    if (!tabId) {
      logger.warn('[MEDIA ACTIVITY] Message from non-tab context, ignoring');
      return;
    }

    logger.info(`[MEDIA ACTIVITY] Tab ${tabId}: ${isPlaying ? 'PLAYING' : 'STOPPED'}`);

    // Check if this is the active tab
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isActiveTab = activeTab?.id === tabId;

    if (!isActiveTab) {
      logger.info(`[MEDIA ACTIVITY] Tab ${tabId} is not active, ignoring`);
      return;
    }

    if (isPlaying) {
      // Media is playing in active tab - clear long inactivity alarm
      logger.info('[MEDIA ACTIVITY] Media playing in active tab, clearing long inactivity alarm');
      chrome.alarms.clear('focusguard-long-inactivity');
    }
  } catch (error) {
    logger.error('[MEDIA ACTIVITY] Failed to handle message', error);
  }
}

/**
 * Initialize background service worker
 */
function initializeBackground(): void {
  try {
    // Register all event listeners
    registerTabListeners();
    registerWindowListeners();
    registerLifecycleListeners();

    // Handle media activity messages from content script
    chrome.runtime.onMessage.addListener((message, sender) => {
      handleMediaActivityMessage(message, sender).catch(error => {
        logger.error('[BACKGROUND] Failed to handle media activity message', error);
      });
      return false; // Not using async response
    });

    // Handle extension startup
    handleExtensionStartup();

    // Clean up invalid idle sessions from queue (stale data from before validation fix)
    idleQueueService.cleanupInvalidSessions().catch(error => {
      logger.error('[BACKGROUND] Failed to cleanup invalid idle sessions', error);
    });

    // Clean up overlapping idle sessions from queue
    idleQueueService.cleanupOverlappingSessions().catch(error => {
      logger.error('[BACKGROUND] Failed to cleanup overlapping idle sessions', error);
    });

    // Start periodic sync using Chrome Alarms API
    syncService.startPeriodicSync();

    // Start idle detection (may fail if chrome.idle is not available)
    try {
      idleService.startIdleDetection();
    } catch (error) {
      logger.error('[BACKGROUND] Failed to start idle detection', error);
      // Continue initialization even if idle detection fails
    }

    // Initialize notification service
    notificationService.initialize().catch((error: unknown) => {
      logger.error('[BACKGROUND] Failed to initialize notification service', error);
    });

    // Initialize development message bridge
    initializeMessageBridge();

    // Start periodic alert evaluation using Chrome Alarms API
    startAlertEvaluation();
  } catch (error) {
    logger.error('[BACKGROUND] Failed to initialize background service worker', error);
    // Don't throw - allow service worker to start even if some features fail
  }
}

/**
 * Start periodic alert evaluation
 */
function startAlertEvaluation(): void {
  // Create alarm for periodic alert evaluation
  chrome.alarms.create('focusguard-alert-evaluation', {
    periodInMinutes: ALERT_CONFIG.evaluationIntervalMinutes,
  });

  logger.info('[BACKGROUND] Alert evaluation started');
}

/**
 * Evaluate alerts and trigger notifications
 */
async function evaluateAndTriggerAlerts(): Promise<void> {
  try {
    logger.info('[BACKGROUND] Evaluating productivity alerts');
    
    const alertResults = await alertEngine.evaluateAlerts();
    
    for (const result of alertResults) {
      if (result.shouldTrigger) {
        logger.info(`[BACKGROUND] Triggering alert: ${result.type}`);
        await notificationService.showAlert(result.type, result.data, result.todaySummary);
      }
    }
  } catch (error) {
    logger.error('[BACKGROUND] Failed to evaluate alerts', error);
  }
}

// Handle alarm events for periodic sync and alert evaluation
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'focusguard-sync-alarm') {
    logger.info('[BACKGROUND] Sync alarm triggered');
    syncService.checkAndSync().catch(error => {
      logger.error('[BACKGROUND] Sync alarm handler failed', error);
    });
  } else if (alarm.name === 'focusguard-alert-evaluation') {
    await evaluateAndTriggerAlerts();
  } else if (alarm.name === 'focusguard-long-inactivity') {
    // Check if user is still idle
    const currentIdleState = idleService.getCurrentState();

    if (currentIdleState.state === 'active') {
      return;
    }

    // Get persisted idleStartTime from alertStateService (for service worker restart resilience)
    const alertState = await alertStateService.getState();
    const idleStartTime = alertState.longInactivity.idleStartTime || currentIdleState.startTime;

    if (!idleStartTime) {
      return;
    }

    const now = Date.now();
    const idleDurationSeconds = Math.floor((now - idleStartTime) / 1000);
    const thresholdSeconds = 10 * 60; // 10 minutes

    if (idleDurationSeconds < thresholdSeconds) {
      return;
    }

    // Check if already triggered (state protection)
    if (alertState.longInactivity.isActive) {
      return;
    }

    // Trigger the long inactivity alert
    try {
      const alertResult = await alertEngine.evaluateAlerts();
      const longInactivityAlert = alertResult.find(r => r.type === 'long_inactivity');

      if (longInactivityAlert && longInactivityAlert.shouldTrigger) {
        await notificationService.showAlert('long_inactivity', longInactivityAlert.data);
      }
    } catch (error) {
      logger.error('[INACTIVITY TIMER] Failed to trigger long inactivity alert', error);
    }
  }
});

// Handle browser shutdown (best-effort only)
// Chrome MV3 does not guarantee async operations complete before termination
// All sessions are already persisted to chrome.storage.local as they end, so data is safe
chrome.runtime.onSuspend.addListener(() => {
  // Fire and forget - don't await since Chrome may terminate before completion
  handleBrowserShutdown().catch(error => {
    logger.error('[BACKGROUND] Failed to handle browser shutdown', error);
  });
  sessionService.endAllSessions().catch(error => {
    logger.error('[BACKGROUND] Failed to end sessions on shutdown', error);
  });
  idleService.endAllIdleSessions().catch(error => {
    logger.error('[BACKGROUND] Failed to end idle sessions on shutdown', error);
  });
});

// Initialize on service worker start
initializeBackground();
