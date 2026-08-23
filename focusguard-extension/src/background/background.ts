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
 * Initialize background service worker
 */
function initializeBackground(): void {
  try {
    // Register all event listeners
    registerTabListeners();
    registerWindowListeners();
    registerLifecycleListeners();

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

    // Initialize development message bridge (only in dev mode)
    initializeMessageBridge();

    // Initialize development test function (only in dev mode)
    initializeDevTestFunction();

    // Start periodic alert evaluation using Chrome Alarms API
    startAlertEvaluation();
  } catch (error) {
    logger.error('[BACKGROUND] Failed to initialize background service worker', error);
    // Don't throw - allow service worker to start even if some features fail
  }
}

/**
 * Initialize development-only test function
 * Only available for manual testing in service worker console
 */
function initializeDevTestFunction(): void {
  // Expose global test function for development testing
  (globalThis as any).__focusGuardTestAlert = async (alertType: 'distraction' | 'break' | 'inactivity' | 'welcome_back'): Promise<void> => {
    logger.info(`[DEV TEST] Manual alert trigger: ${alertType}`);
    
    // Map simple names to internal alert types
    const alertTypeMap: Record<string, 'distraction' | 'break_reminder' | 'long_inactivity' | 'welcome_back'> = {
      'distraction': 'distraction',
      'break': 'break_reminder',
      'inactivity': 'long_inactivity',
      'welcome_back': 'welcome_back',
    };

    const internalAlertType = alertTypeMap[alertType];
    if (!internalAlertType) {
      logger.error(`[DEV TEST] Unknown alert type: ${alertType}`);
      throw new Error(`Unknown alert type: ${alertType}. Use: distraction, break, inactivity, welcome_back`);
    }

    // DEV-ONLY SAMPLE DATA - Alert-specific message data only (no productivitySummary)
    // TODAY'S ACTIVITY will be fetched from real backend API
    // Duration fields removed since messages no longer display them
    const sampleDataMap: Record<string, import('../services/notificationService').AlertData> = {
      'distraction': {},
      'break': {},
      'inactivity': {},
      'welcome_back': {},
    };

    // Fetch real today's summary from backend API
    console.log('[POPUP TEST] Fetching real today\'s summary for dev test');
    const { analyticsService } = await import('../services/analyticsService');
    const todaySummary = await analyticsService.getTodaySummary();

    if (!todaySummary) {
      console.log('[POPUP TEST] Backend today\'s summary unavailable, dev test will show "Updating..."');
    } else {
      console.log('[POPUP DATA TRACE] todaySummary received:', JSON.stringify(todaySummary, null, 2));
    }

    // Trigger notification with alert-specific data and real today's summary
    try {
      console.log('[POPUP DATA TRACE] data source: DEV_TEST - Alert message from sample, TODAY\'S ACTIVITY from backend');
      console.log('[POPUP DATA TRACE] alertData (sample):', JSON.stringify(sampleDataMap[alertType], null, 2));
      await notificationService.showAlert(internalAlertType, sampleDataMap[alertType], todaySummary);
      logger.info(`[DEV TEST] Alert window triggered for: ${alertType}`);
    } catch (error) {
      logger.error(`[DEV TEST] Alert window failed for: ${alertType}`, error);
      throw error;
    }
  };

  logger.info('[DEV TEST] FocusGuard alert testing enabled.');
  logger.info('[DEV TEST] Use __focusGuardTestAlert("distraction")');
  logger.info('[DEV TEST] Use __focusGuardTestAlert("break")');
  logger.info('[DEV TEST] Use __focusGuardTestAlert("inactivity")');
  logger.info('[DEV TEST] Use __focusGuardTestAlert("welcome_back")');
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
        console.log('[POPUP DATA TRACE] background.ts passing to notificationService');
        console.log('[POPUP DATA TRACE] alert type:', result.type);
        console.log('[POPUP DATA TRACE] alertData:', JSON.stringify(result.data, null, 2));
        console.log('[POPUP DATA TRACE] todaySummary:', JSON.stringify(result.todaySummary, null, 2));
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
    console.log('[WELCOME BACK DEBUG] Long inactivity alarm fired');

    // Check if user is still idle
    const currentIdleState = idleService.getCurrentState();
    console.log('[WELCOME BACK DEBUG] Current idle state:', currentIdleState.state);

    if (currentIdleState.state === 'active') {
      console.log('[WELCOME BACK DEBUG] User is active - alarm ignored');
      return;
    }

    // Get persisted idleStartTime from alertStateService (for service worker restart resilience)
    const alertState = await alertStateService.getState();
    const idleStartTime = alertState.longInactivity.idleStartTime || currentIdleState.startTime;

    if (!idleStartTime) {
      console.log('[WELCOME BACK DEBUG] No idleStartTime found - alarm ignored');
      return;
    }

    const now = Date.now();
    const idleDurationSeconds = Math.floor((now - idleStartTime) / 1000);
    const thresholdSeconds = ALERT_CONFIG.longInactivityMinutes * 60;

    console.log('[WELCOME BACK DEBUG] Idle duration:', idleDurationSeconds, 'seconds, threshold:', thresholdSeconds, 'seconds');

    if (idleDurationSeconds < thresholdSeconds) {
      console.log('[WELCOME BACK DEBUG] Idle duration below threshold - alarm ignored');
      return;
    }

    // Check if already triggered (state protection)
    if (alertState.longInactivity.isActive) {
      console.log('[WELCOME BACK DEBUG] longInactivity already active - alarm ignored');
      return;
    }

    // NOW set longInactivity.isActive = true - user has officially entered LONG_INACTIVITY state
    console.log('[WELCOME BACK DEBUG] Setting longInactivity.isActive = true - user now in LONG_INACTIVITY state');
    await alertStateService.startLongInactivity();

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
