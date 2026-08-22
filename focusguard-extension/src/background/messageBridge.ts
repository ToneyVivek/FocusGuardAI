/**
 * Development-only Message Bridge
 * Allows dashboard to trigger extension alerts for testing
 * Only enabled in development builds
 */

import { notificationService } from '../services/notificationService';
import { alertStateService } from '../services/alertStateService';
import { logger } from '../utils/logger';

export type TestAlertType = 'distraction' | 'break_reminder' | 'long_inactivity' | 'welcome_back';

interface TestAlertMessage {
  type: 'TEST_ALERT';
  alertType: TestAlertType;
}

interface ResetAlertStateMessage {
  type: 'RESET_ALERT_STATE';
}

type BridgeMessage = TestAlertMessage | ResetAlertStateMessage;

/**
 * Initialize development message bridge
 * Only enabled in development mode
 */
export function initializeMessageBridge(): void {
  // Check if we're in development mode
  const isDevelopment = import.meta.env.MODE === 'development' || 
                        chrome.runtime.getManifest().version.includes('dev');

  if (!isDevelopment) {
    logger.info('[MESSAGE BRIDGE] Development mode not detected, skipping bridge initialization');
    return;
  }

  logger.info('[MESSAGE BRIDGE] Initializing development message bridge');

  // Listen for external messages from dashboard (via externally_connectable)
  chrome.runtime.onMessageExternal.addListener((message: BridgeMessage, sender, sendResponse) => {
    // Verify sender origin (localhost:5173)
    if (sender.origin !== 'http://localhost:5173') {
      logger.warn('[MESSAGE BRIDGE] Message from unauthorized origin:', sender.origin);
      sendResponse({ success: false, error: 'Unauthorized origin' });
      return false;
    }

    handleMessage(message).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      logger.error('[MESSAGE BRIDGE] Failed to handle message', error);
      sendResponse({ success: false, error: String(error) });
    });

    // Return true to indicate async response
    return true;
  });

  // Also listen for internal messages (for extension popup/options)
  chrome.runtime.onMessage.addListener((message: BridgeMessage, _sender, sendResponse) => {
    handleMessage(message).then(() => {
      sendResponse({ success: true });
    }).catch((error) => {
      logger.error('[MESSAGE BRIDGE] Failed to handle internal message', error);
      sendResponse({ success: false, error: String(error) });
    });

    return true;
  });
}

/**
 * Handle incoming message
 */
async function handleMessage(message: BridgeMessage): Promise<void> {
  switch (message.type) {
    case 'TEST_ALERT':
      await handleTestAlert(message.alertType);
      break;
    case 'RESET_ALERT_STATE':
      await handleResetAlertState();
      break;
    default:
      throw new Error(`Unknown message type: ${(message as any).type}`);
  }
}

/**
 * Handle test alert request
 */
async function handleTestAlert(alertType: TestAlertType): Promise<void> {
  logger.info(`[MESSAGE BRIDGE] Test alert requested: ${alertType}`);

  // For testing purposes, bypass cooldowns and directly show notification
  await notificationService.showAlert(alertType);
}

/**
 * Handle reset alert state request
 */
async function handleResetAlertState(): Promise<void> {
  logger.info('[MESSAGE BRIDGE] Reset alert state requested');
  await alertStateService.resetState();
}
