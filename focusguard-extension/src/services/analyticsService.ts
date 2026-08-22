/**
 * Analytics Service for FocusGuard Extension
 * Fetches today's productivity summary from backend API
 * Uses the EXACT same endpoint and response structure as the dashboard
 */

import { apiClient } from '../api/client';
import { authService } from './auth';
import { logger } from '../utils/logger';
import { storageService } from './storage';

/**
 * Storage key for cached today's summary
 */
const TODAY_SUMMARY_CACHE_KEY = 'today_productivity_summary';
const CACHE_DURATION_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Backend summary response structure - EXACT match with dashboard UserSummaryResponseV2
 */
interface BackendSummaryResponse {
  metrics: {
    total_focus_time: number;
    productive_time: number;
    neutral_time: number;
    non_productive_time: number;
    idle_time: number;
    completed_sessions: number;
    idle_sessions: number;
    activity_events: number;
  };
  productivity: {
    productive: { duration_seconds: number; percentage: number };
    neutral: { duration_seconds: number; percentage: number };
    non_productive: { duration_seconds: number; percentage: number };
  };
  categories: {
    categories: Array<{
      category: string;
      duration_seconds: number;
      percentage: number;
      session_count: number;
    }>;
  };
  domains: {
    domains: Array<{
      domain: string;
      duration_seconds: number;
      session_count: number;
    }>;
  };
  focus_score: {
    score: number;
    productive_time: number;
    total_active_time: number;
  };
}

/**
 * Productivity Summary structure (matches extension type)
 */
interface ProductivitySummary {
  productiveSeconds: number;
  nonProductiveSeconds: number;
  idleSeconds: number;
  focusScore: number;
}

/**
 * Analytics Service
 */
class AnalyticsService {
  private cachedSummary: ProductivitySummary | null = null;
  private cacheExpiry: number = 0;

  /**
   * Get today's productivity summary from backend
   * Returns cached summary if available and not expired
   * Falls back to null if API call fails
   */
  async getTodaySummary(): Promise<ProductivitySummary | null> {
    const now = Date.now();

    // Return cached summary if still valid
    if (this.cachedSummary && now < this.cacheExpiry) {
      console.log('[ANALYTICS CACHE] HIT - Using in-memory cached summary');
      console.log('[ANALYTICS CACHE] Cached data:', JSON.stringify(this.cachedSummary, null, 2));
      console.log('[ANALYTICS CACHE] Cache expiry:', new Date(this.cacheExpiry).toISOString());
      logger.info('[ANALYTICS SERVICE] Using cached today\'s summary');
      return this.cachedSummary;
    }

    console.log('[ANALYTICS CACHE] MISS - Fetching fresh data from backend');

    // Check authentication status API call
    const isAuth = await authService.isAuthenticated();
    if (!isAuth) {
      logger.warn('[ANALYTICS SERVICE] User not authenticated, cannot fetch today\'s summary');
      return null;
    }

    // Ensure API client has valid token
    const user = await authService.restoreSession();
    if (!user) {
      logger.warn('[ANALYTICS SERVICE] Failed to restore session, cannot fetch today\'s summary');
      return null;
    }

    try {
      console.log('[POPUP API] Requesting /analytics/v2/me/today');

      // Fetch today's summary from backend - EXACT same endpoint as dashboard
      const response = await apiClient.get<BackendSummaryResponse>('/analytics/v2/me/today');

      console.log('[POPUP API] Response success:', response.success);
      console.log('[POPUP API] Response:', JSON.stringify(response.data, null, 2));

      if (!response.data || !response.data.metrics || !response.data.focus_score) {
        console.log('[POPUP API ERROR] Invalid response structure from backend');
        logger.error('[ANALYTICS SERVICE] Invalid response structure from backend');
        return null;
      }

      // Convert backend response to extension format - EXACT same field mapping as dashboard
      const summary: ProductivitySummary = {
        productiveSeconds: response.data.metrics.productive_time || 0,
        nonProductiveSeconds: response.data.metrics.non_productive_time || 0,
        idleSeconds: response.data.metrics.idle_time || 0,
        focusScore: Math.round(response.data.focus_score.score || 0), // Use backend-calculated score
      };

      console.log('[POPUP API] Mapped summary:', JSON.stringify(summary, null, 2));

      // Cache the summary
      this.cachedSummary = summary;
      this.cacheExpiry = now + CACHE_DURATION_MS;

      console.log('[POPUP API] Fresh backend data - Cache expiry:', new Date(this.cacheExpiry).toISOString());

      // Also persist to storage for recovery across service worker restarts
      await storageService.set(TODAY_SUMMARY_CACHE_KEY, {
        summary,
        expiry: this.cacheExpiry,
      });

      logger.info('[ANALYTICS SERVICE] Fetched today\'s summary from backend:', summary);
      return summary;
    } catch (error) {
      console.log('[POPUP API ERROR] Failed to fetch /analytics/v2/me/today');
      console.log('[POPUP API ERROR] Error:', error);
      logger.error('[ANALYTICS SERVICE] Failed to fetch today\'s summary from backend', error);

      // Try to load from storage as fallback - use LAST SUCCESSFUL BACKEND RESPONSE
      const cached = await storageService.get<{ summary: ProductivitySummary; expiry: number }>(TODAY_SUMMARY_CACHE_KEY);
      if (cached && cached.summary && now < cached.expiry) {
        console.log('[POPUP API] Cached backend data - Using last successful backend response');
        console.log('[POPUP API] Cached data:', JSON.stringify(cached.summary, null, 2));
        console.log('[POPUP API] Cache expiry:', new Date(cached.expiry).toISOString());
        logger.info('[ANALYTICS SERVICE] Using stored cached summary as fallback');
        this.cachedSummary = cached.summary;
        this.cacheExpiry = cached.expiry;
        return cached.summary;
      }

      console.log('[POPUP API ERROR] No valid cache available - Returning null (popup will show "Updating activity...")');
      return null; // DO NOT return fake zeroes
    }
  }

  /**
   * Clear cached summary (useful for testing or logout)
   */
  clearCache(): void {
    this.cachedSummary = null;
    this.cacheExpiry = 0;
    storageService.remove(TODAY_SUMMARY_CACHE_KEY).catch((error: unknown) => {
      logger.error('[ANALYTICS SERVICE] Failed to clear cached summary from storage', error);
    });
  }
}

/**
 * Singleton analytics service instance
 */
export const analyticsService = new AnalyticsService();
