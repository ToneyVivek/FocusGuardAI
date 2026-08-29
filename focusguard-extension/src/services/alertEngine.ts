/**
 * Alert Engine Service for Extension
 * Evaluates session and idle data to trigger productivity alerts
 * Reuses existing extension session/idle tracking
 */

import { alertStateService } from './alertStateService';
import { sessionQueueService } from './sessionQueue';
import { idleQueueService } from './idleQueue';
import { sessionService } from './session';
import { idleService } from './idle';
import { analyticsService } from './analyticsService';
import { logger } from '../utils/logger';
import { ALERT_CONFIG } from '../config';
import type { WebsiteSession } from '../types/session';
import type { IdleSession } from '../types/idle';
import type { ProductivitySummary } from './notificationService';

export interface AlertResult {
  type: 'distraction' | 'break_reminder' | 'long_inactivity' | 'welcome_back';
  shouldTrigger: boolean;
  data?: Record<string, never>;
  todaySummary?: ProductivitySummary | null;
}

/**
 * Alert Engine Service
 */
class AlertEngine {
  /**
   * Evaluate all alert conditions based on recent session and idle data
   */
  async evaluateAlerts(): Promise<AlertResult[]> {
    const results: AlertResult[] = [];

    // Get recent sessions and idle sessions from queues
    const sessionQueueItems = await sessionQueueService.getQueue();
    const idleQueueItems = await idleQueueService.getQueue();

    // Extract WebsiteSession and IdleSession from queue items
    const sessions = sessionQueueItems.map(item => item.data).filter(s => s != null);
    const idleSessions = idleQueueItems.map(item => item.data).filter(s => s != null);

    // Include current active session if exists
    const currentSession = sessionService.getCurrentSession();
    if (currentSession && currentSession.lifecycleState === 'ACTIVE') {
      const now = Date.now();
      const elapsedMs = now - currentSession.startTime;
      const elapsedSeconds = Math.floor(elapsedMs / 1000);
      const elapsedMinutes = Math.floor(elapsedSeconds / 60);

      const currentSessionAsWebsiteSession: WebsiteSession = {
        sessionId: currentSession.sessionId,
        userId: currentSession.userId,
        organizationId: currentSession.organizationId,
        tabId: currentSession.tabId,
        windowId: currentSession.windowId,
        url: currentSession.url,
        hostname: currentSession.hostname,
        domain: currentSession.domain,
        title: currentSession.title,
        category: currentSession.category,
        startTime: currentSession.startTime,
        endTime: now, // Current time for evaluation
        durationMs: elapsedMs,
        durationSeconds: elapsedSeconds,
        durationMinutes: elapsedMinutes,
        uploaded: false,
      };

      sessions.push(currentSessionAsWebsiteSession);
    }

    // Combine into activity data format
    const activities = this.convertToActivityData(sessions, idleSessions);

    // Try to fetch today's summary from backend (authoritative source)
    let todayProductivitySummary = await analyticsService.getTodaySummary();

    // NO LOCAL FALLBACK FOR POPUP SUMMARY - Only use backend data

    // NO LOCAL FALLBACK FOR POPUP SUMMARY - Only use backend data
    if (!todayProductivitySummary) {
      logger.warn('[ALERT ENGINE] Backend summary unavailable, popup will show updating state');
      // Do NOT use local calculation for popup summary
    }

    // Check distraction alert
    const distractionResult = await this.evaluateDistractionAlert(activities);
    if (distractionResult.shouldTrigger) {
      distractionResult.todaySummary = todayProductivitySummary;
      console.log('[ALERT ENGINE] Distraction result with today\'s summary:', todayProductivitySummary);
      results.push(distractionResult);
    }

    // Check break reminder
    const breakResult = await this.evaluateBreakReminder(activities);
    if (breakResult.shouldTrigger) {
      breakResult.todaySummary = todayProductivitySummary;
      console.log('[ALERT ENGINE] Break result with today\'s summary:', todayProductivitySummary);
      results.push(breakResult);
    }

    // Check long inactivity
    const inactivityResult = await this.evaluateLongInactivity(activities);
    if (inactivityResult.shouldTrigger) {
      inactivityResult.todaySummary = todayProductivitySummary;
      console.log('[ALERT ENGINE] Inactivity result with today\'s summary:', todayProductivitySummary);
      results.push(inactivityResult);
    }

    // Check for welcome back (resuming from long inactivity)
    const welcomeBackResult = await this.evaluateWelcomeBack(activities);
    if (welcomeBackResult.shouldTrigger) {
      welcomeBackResult.todaySummary = todayProductivitySummary;
      console.log('[ALERT ENGINE] Welcome back result with today\'s summary:', todayProductivitySummary);
      results.push(welcomeBackResult);
    }

    return results;
  }

  /**
   * Convert sessions and idle sessions to activity data format
   */
  private convertToActivityData(
    sessions: WebsiteSession[],
    idleSessions: IdleSession[]
  ): Array<{
    type: 'activity' | 'idle';
    session_start_time: number;
    session_end_time: number;
    duration_seconds: number;
    productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
  }> {
    const activities: Array<{
      type: 'activity' | 'idle';
      session_start_time: number;
      session_end_time: number;
      duration_seconds: number;
      productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
    }> = [];

    // Convert website sessions to activity data
    sessions.forEach((session) => {
      if (session.startTime && session.endTime) {
        activities.push({
          type: 'activity',
          session_start_time: session.startTime,
          session_end_time: session.endTime,
          duration_seconds: session.durationSeconds || 0,
          productivity_classification: this.classifyProductivity(session.category),
        });
      }
    });

    // Convert idle sessions to activity data
    idleSessions.forEach(idleSession => {
      if (idleSession.startTime && idleSession.endTime) {
        activities.push({
          type: 'idle',
          session_start_time: idleSession.startTime,
          session_end_time: idleSession.endTime,
          duration_seconds: idleSession.durationSeconds || 0,
        });
      }
    });

    return activities;
  }

  /**
   * Classify website category as productive/non-productive/neutral
   */
  private classifyProductivity(
    category: string
  ): 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL' {
    const productive = ['DEVELOPMENT', 'PRODUCTIVITY', 'EDUCATION', 'SEARCH'];
    const nonProductive = ['ENTERTAINMENT', 'SOCIAL_MEDIA', 'SHOPPING'];
    
    if (productive.includes(category)) return 'PRODUCTIVE';
    if (nonProductive.includes(category)) return 'NON_PRODUCTIVE';
    return 'NEUTRAL';
  }

  /**
   * Evaluate distraction alert condition
   * Trigger when: >= min active time in window AND non-productive >= threshold of active time
   */
  private async evaluateDistractionAlert(
    activities: Array<{
      type: 'activity' | 'idle';
      session_start_time: number;
      session_end_time: number;
      duration_seconds: number;
      productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
    }>
  ): Promise<AlertResult> {
    const cooldownAllowed = await alertStateService.canTriggerDistractionAlert();

    if (!cooldownAllowed) {
      return { type: 'distraction', shouldTrigger: false };
    }

    const now = Date.now();
    const windowStart = now - ALERT_CONFIG.distractionWindowMinutes * 60 * 1000;

    // Filter activities that overlap with the window
    const windowActivities = activities.filter((a) => {
      // Activity must overlap with the window
      return a.session_end_time >= windowStart && a.session_start_time <= now;
    });

    // Calculate active time within the window (exclude idle sessions)
    const activeActivities = windowActivities.filter((a) => a.type === 'activity');
    let totalActiveSeconds = 0;

    for (const activity of activeActivities) {
      // Calculate overlap with window
      const overlapStart = Math.max(activity.session_start_time, windowStart);
      const overlapEnd = Math.min(activity.session_end_time, now);
      const overlapSeconds = Math.max(0, (overlapEnd - overlapStart) / 1000);
      totalActiveSeconds += overlapSeconds;
    }

    const totalActiveMinutes = totalActiveSeconds / 60;

    // Need at least minimum active time
    if (totalActiveMinutes < ALERT_CONFIG.distractionMinActiveMinutes) {
      return { type: 'distraction', shouldTrigger: false };
    }

    // Calculate non-productive active time within the window (exclude idle and neutral)
    const nonProductiveActivities = activeActivities.filter(
      (a) => a.productivity_classification === 'NON_PRODUCTIVE'
    );
    let nonProductiveSeconds = 0;

    for (const activity of nonProductiveActivities) {
      // Calculate overlap with window
      const overlapStart = Math.max(activity.session_start_time, windowStart);
      const overlapEnd = Math.min(activity.session_end_time, now);
      const overlapSeconds = Math.max(0, (overlapEnd - overlapStart) / 1000);
      nonProductiveSeconds += overlapSeconds;
    }

    const nonProductivePercentage = (nonProductiveSeconds / totalActiveSeconds) * 100;

    // Trigger if non-productive >= threshold
    if (nonProductivePercentage >= ALERT_CONFIG.distractionNonProductivePercentage) {
      await alertStateService.triggerDistractionAlert();
      return {
        type: 'distraction',
        shouldTrigger: true,
      };
    }

    return { type: 'distraction', shouldTrigger: false };
  }

  /**
   * Evaluate break reminder condition
   * Trigger when: threshold consecutive minutes of productive work
   */
  private async evaluateBreakReminder(
    activities: Array<{
      type: 'activity' | 'idle';
      session_start_time: number;
      session_end_time: number;
      duration_seconds: number;
      productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
    }>
  ): Promise<AlertResult> {
    const cooldownAllowed = await alertStateService.canTriggerBreakReminder();

    if (!cooldownAllowed) {
      return { type: 'break_reminder', shouldTrigger: false };
    }

    const now = Date.now();
    const thresholdStart = now - ALERT_CONFIG.breakProductiveMinutes * 60 * 1000;

    // Filter activities that overlap with the window
    const windowActivities = activities.filter((a) => {
      return a.session_end_time >= thresholdStart && a.session_start_time <= now;
    });

    // Calculate productive active time (exclude idle and non-productive)
    const productiveActivities = windowActivities.filter(
      (a) => a.type === 'activity' && a.productivity_classification === 'PRODUCTIVE'
    );

    let productiveSeconds = 0;

    for (const activity of productiveActivities) {
      // Calculate overlap with window
      const overlapStart = Math.max(activity.session_start_time, thresholdStart);
      const overlapEnd = Math.min(activity.session_end_time, now);
      const overlapSeconds = Math.max(0, (overlapEnd - overlapStart) / 1000);
      productiveSeconds += overlapSeconds;
    }

    const productiveMinutes = productiveSeconds / 60;

    // Check if we have threshold minutes of productive work
    if (productiveMinutes >= ALERT_CONFIG.breakProductiveMinutes) {
      // Verify it's mostly consecutive (no long gaps > 5 minutes)
      const sortedActivities = [...productiveActivities].sort(
        (a, b) => a.session_start_time - b.session_start_time
      );

      let consecutiveMinutes = 0;
      let currentStreakMinutes = 0;

      for (let i = 0; i < sortedActivities.length; i++) {
        const current = sortedActivities[i];
        const currentMinutes = current.duration_seconds / 60;
        currentStreakMinutes += currentMinutes;

        if (i > 0) {
          const prev = sortedActivities[i - 1];
          const prevEnd = prev.session_end_time;
          const currentStart = current.session_start_time;
          const gapMinutes = (currentStart - prevEnd) / (60 * 1000);

          // If gap > 5 minutes, reset streak
          if (gapMinutes > 5) {
            currentStreakMinutes = currentMinutes;
          }
        }

        consecutiveMinutes = Math.max(consecutiveMinutes, currentStreakMinutes);
      }

      if (consecutiveMinutes >= ALERT_CONFIG.breakProductiveMinutes) {
        await alertStateService.triggerBreakReminder();
        return {
          type: 'break_reminder',
          shouldTrigger: true,
        };
      }
    }

    return { type: 'break_reminder', shouldTrigger: false };
  }

  /**
   * Evaluate long inactivity alert condition
   * Trigger when: User is idle for >= threshold minutes (current or completed session)
   */
  private async evaluateLongInactivity(
    activities: Array<{
      type: 'activity' | 'idle';
      session_start_time: number;
      session_end_time: number;
      duration_seconds: number;
      productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
    }>
  ): Promise<AlertResult> {
    const stateAllowed = await alertStateService.canTriggerLongInactivity();

    if (!stateAllowed) {
      return { type: 'long_inactivity', shouldTrigger: false };
    }

    const now = Date.now();
    const thresholdMinutes = ALERT_CONFIG.longInactivityMinutes;
    const thresholdSeconds = thresholdMinutes * 60;

    // FIRST: Check current active idle period (user is still idle)
    const currentIdleState = idleService.getCurrentState();
    if (currentIdleState.state !== 'active' && currentIdleState.startTime) {
      const idleDurationMs = now - currentIdleState.startTime;
      const idleDurationSeconds = Math.floor(idleDurationMs / 1000);

      if (idleDurationSeconds >= thresholdSeconds) {
        await alertStateService.startLongInactivity();
        return {
          type: 'long_inactivity',
          shouldTrigger: true,
        };
      }
    }

    // SECOND: Check completed idle sessions (user was idle, now active)
    // Only check sessions that meet duration threshold, regardless of when they started
    const completedIdleSessions = activities.filter((a) => {
      if (a.type !== 'idle') return false;
      const idleMinutes = a.duration_seconds / 60;
      return idleMinutes >= thresholdMinutes;
    });

    if (completedIdleSessions.length > 0) {
      await alertStateService.startLongInactivity();
      return {
        type: 'long_inactivity',
        shouldTrigger: true,
      };
    }

    return { type: 'long_inactivity', shouldTrigger: false };
  }

  /**
   * Evaluate welcome back condition
   * DISABLED: Welcome Back now triggers only on successful login, not idle/activity transitions
   * This method is kept for compatibility but always returns false
   */
  private async evaluateWelcomeBack(
    _activities: Array<{
      type: 'activity' | 'idle';
      session_start_time: number;
      session_end_time: number;
      duration_seconds: number;
      productivity_classification?: 'PRODUCTIVE' | 'NON_PRODUCTIVE' | 'NEUTRAL';
    }>
  ): Promise<AlertResult> {
    // Welcome Back is now triggered only on successful login in AuthContext
    // This idle/activity-based trigger is disabled
    return { type: 'welcome_back', shouldTrigger: false };
  }
}

/**
 * Singleton alert engine instance
 */
export const alertEngine = new AlertEngine();
