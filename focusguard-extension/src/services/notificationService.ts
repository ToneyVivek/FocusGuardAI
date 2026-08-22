/**
 * Alert Window Service
 * Manages custom productivity alert windows using Chrome Windows API
 */

import { logger } from '../utils/logger';

export type ProductivityAlertType = 'distraction' | 'break_reminder' | 'long_inactivity' | 'welcome_back';

export interface ProductivitySummary {
  productiveSeconds: number;
  nonProductiveSeconds: number;
  idleSeconds: number;
  focusScore: number;
}

export interface AlertData {
  productivitySummary?: ProductivitySummary;
}

interface AlertWindowPreferences {
  position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'custom';
  customX?: number;
  customY?: number;
  width?: number;
  height?: number;
}

const STORAGE_KEY = 'focusguard_alert_window_preferences';

/**
 * Alert Window Service
 */
class NotificationService {
  private currentWindowId: number | null = null;
  private saveTimeout: ReturnType<typeof setTimeout> | null = null;

  /**
   * Get window preferences from storage
   */
  private async getPreferences(): Promise<AlertWindowPreferences> {
    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      const prefs = (stored[STORAGE_KEY] as AlertWindowPreferences) || { position: 'top-right' };
      console.log('[ALERT WINDOW] Loading preferences');
      console.log('position:', { type: prefs.position, x: prefs.customX, y: prefs.customY });
      console.log('size:', { width: prefs.width, height: prefs.height });
      return prefs;
    } catch (error) {
      logger.error('[ALERT WINDOW] Failed to get preferences', error);
      return { position: 'top-right' };
    }
  }

  /**
   * Calculate window position based on preferences and screen bounds
   */
  private async calculateWindowPosition(
    preferredWidth: number,
    preferredHeight: number,
    preferences: AlertWindowPreferences
  ): Promise<{ left?: number; top?: number; width: number; height: number }> {
    try {
      // Get display info
      const displayInfo = await new Promise<any[]>((resolve, reject) => {
        if (chrome.system && chrome.system.display) {
          chrome.system.display.getInfo((displays) => {
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve(displays);
            }
          });
        } else {
          // Fallback if system.display API not available
          resolve([{ workArea: { left: 0, top: 0, width: 1920, height: 1080 } }]);
        }
      });

      // Use primary display
      const display = displayInfo[0];
      const workArea = display.workArea || { left: 0, top: 0, width: 1920, height: 1080 };

      // Ensure window size fits within work area (with minimum size of 320px)
      const margin = 20;
      const minWidth = 320;
      const minHeight = 220;
      
      // Use saved size if available, otherwise use preferred size
      let width = preferences.width || preferredWidth;
      let height = preferences.height || preferredHeight;
      
      // Clamp to work area
      width = Math.min(width, workArea.width - margin * 2);
      height = Math.min(height, workArea.height - margin * 2);
      
      // Enforce minimums
      width = Math.max(width, minWidth);
      height = Math.max(height, minHeight);

      let left: number;
      let top: number;

      switch (preferences.position) {
        case 'top-left':
          left = workArea.left + margin;
          top = workArea.top + margin;
          break;
        case 'top-right':
          left = workArea.left + workArea.width - width - margin;
          top = workArea.top + margin;
          break;
        case 'bottom-left':
          left = workArea.left + margin;
          top = workArea.top + workArea.height - height - margin;
          break;
        case 'bottom-right':
          left = workArea.left + workArea.width - width - margin;
          top = workArea.top + workArea.height - height - margin;
          break;
        case 'custom':
          // For custom position, validate against current work area
          if (preferences.customX !== undefined && preferences.customY !== undefined) {
            left = preferences.customX;
            top = preferences.customY;
          } else {
            left = workArea.left + workArea.width - width - margin;
            top = workArea.top + margin;
          }
          break;
        default:
          left = workArea.left + workArea.width - width - margin;
          top = workArea.top + margin;
      }

      // Clamp to ensure at least 50% of window is within work area
      const minVisibleWidth = width * 0.5;
      const minVisibleHeight = height * 0.5;
      
      left = Math.max(workArea.left - width + minVisibleWidth, Math.min(left, workArea.left + workArea.width - minVisibleWidth));
      top = Math.max(workArea.top - height + minVisibleHeight, Math.min(top, workArea.top + workArea.height - minVisibleHeight));

      // Final safety clamp to ensure window is fully within work area if possible
      left = Math.max(workArea.left, Math.min(left, workArea.left + workArea.width - width));
      top = Math.max(workArea.top, Math.min(top, workArea.top + workArea.height - height));

      return { left, top, width, height };
    } catch (error) {
      logger.error('[ALERT WINDOW] Failed to calculate window position', error);
      // Return safe fallback values
      return { left: 100, top: 100, width: preferredWidth, height: preferredHeight };
    }
  }

  /**
   * Show a productivity alert window
   */
  async showAlert(alertType: ProductivityAlertType, data?: AlertData, todaySummary?: ProductivitySummary | null): Promise<void> {
    console.log('[POPUP DATA TRACE] notificationService.showAlert called');
    console.log('[POPUP DATA TRACE] alert type:', alertType);
    console.log('[POPUP DATA TRACE] alertData received:', JSON.stringify(data, null, 2));
    console.log('[POPUP DATA TRACE] todaySummary received:', JSON.stringify(todaySummary, null, 2));

    // Merge todaySummary into data for backward compatibility with popup
    // AlertWindow expects productivitySummary field
    const finalData = data ? { ...data, productivitySummary: todaySummary } : { productivitySummary: todaySummary };
    console.log('[POPUP DATA TRACE] final payload:', JSON.stringify(finalData, null, 2));

    if (!todaySummary) {
      console.log('[POPUP API] Today\'s summary unavailable - popup will show "Updating..."');
    }
    try {
      // Close existing alert window if open (prevent stacking)
      if (this.currentWindowId !== null) {
        try {
          await chrome.windows.remove(this.currentWindowId);
          this.currentWindowId = null;
        } catch (error) {
          // Window might already be closed, ignore error
          logger.info('[ALERT WINDOW] Previous window already closed');
        }
      }

      // Get preferences and calculate position
      const preferences = await this.getPreferences();
      const position = await this.calculateWindowPosition(400, 240, preferences);

      console.log('[ALERT WINDOW] Creating window');
      console.log('position:', { left: position.left, top: position.top });
      console.log('size:', { width: position.width, height: position.height });

      // Build URL with alert type and data
      const urlParams = new URLSearchParams();
      urlParams.set('type', alertType);
      if (finalData) {
        const serialized = JSON.stringify(finalData);
        console.log('[POPUP DATA TRACE] URL payload:', serialized);
        urlParams.set('data', serialized);
      }
      const alertUrl = chrome.runtime.getURL(`alert.html?${urlParams.toString()}`);

      // First create window without position to avoid bounds error
      const window = await new Promise<chrome.windows.Window>((resolve, reject) => {
        chrome.windows.create(
          {
            url: alertUrl,
            type: 'popup',
            width: position.width,
            height: position.height,
            focused: true,
          },
          (createdWindow) => {
            if (chrome.runtime.lastError) {
              logger.error('[ALERT WINDOW] Failed to create window', chrome.runtime.lastError);
              reject(chrome.runtime.lastError);
            } else {
              logger.info(`[ALERT WINDOW] Created window: ${createdWindow?.id}`);
              resolve(createdWindow!);
            }
          }
        );
      });

      // Then move it to the desired position if we have valid coordinates
      if (window.id && position.left !== undefined && position.top !== undefined) {
        try {
          await chrome.windows.update(window.id, {
            left: position.left,
            top: position.top,
          });
        } catch (error) {
          // If moving fails, window is still visible at default position
          logger.info('[ALERT WINDOW] Failed to move window, using default position');
        }
      }

      this.currentWindowId = window.id || null;

      // Listen for window close to reset tracking
      if (window.id) {
        chrome.windows.onRemoved.addListener((windowId) => {
          if (windowId === window.id) {
            this.currentWindowId = null;
          }
        });
      }
    } catch (error) {
      logger.error('[ALERT WINDOW] Failed to show alert', error);
    }
  }

  /**
   * Clear the alert window
   */
  async clearAlert(): Promise<void> {
    if (this.currentWindowId !== null) {
      try {
        await chrome.windows.remove(this.currentWindowId);
        this.currentWindowId = null;
        logger.info('[ALERT WINDOW] Cleared alert window');
      } catch (error) {
        logger.error('[ALERT WINDOW] Failed to clear alert window', error);
      }
    }
  }

  /**
   * Save window bounds with debouncing
   */
  private saveWindowBounds(_windowId: number, bounds: { left?: number; top?: number; width?: number; height?: number }): void {
    // Clear existing timeout
    if (this.saveTimeout) {
      clearTimeout(this.saveTimeout);
    }

    // Debounce save to avoid excessive writes
    this.saveTimeout = setTimeout(async () => {
      try {
        const currentPrefs = await this.getPreferences();
        const updatedPrefs: AlertWindowPreferences = {
          ...currentPrefs,
          position: 'custom',
          customX: bounds.left,
          customY: bounds.top,
          width: bounds.width,
          height: bounds.height,
        };
        await chrome.storage.local.set({ [STORAGE_KEY]: updatedPrefs });
        console.log('[ALERT WINDOW] Saving bounds');
        console.log('position:', { x: bounds.left, y: bounds.top });
        console.log('size:', { width: bounds.width, height: bounds.height });
      } catch (error) {
        logger.error('[ALERT WINDOW] Failed to save window bounds', error);
      }
    }, 500); // 500ms debounce
  }

  /**
   * Initialize alert window service
   */
  async initialize(): Promise<void> {
    // Listen for window bounds changes to save position/size
    chrome.windows.onBoundsChanged.addListener(async (window) => {
      if (window.id === this.currentWindowId && window.left !== undefined && window.top !== undefined) {
        this.saveWindowBounds(window.id, {
          left: window.left,
          top: window.top,
          width: window.width,
          height: window.height,
        });
      }
    });

    logger.info('[ALERT WINDOW] Alert window service initialized');
  }
}

/**
 * Singleton notification service instance
 */
export const notificationService = new NotificationService();
