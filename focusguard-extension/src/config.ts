/**
 * Centralized Configuration for FocusGuard Extension
 */

/**
 * Application Configuration
 */
export const config = {
  /**
   * Enable logging
   */
  enableLogging: true,

  /**
   * API base URL
   * Includes /api/v1 prefix for all API routes
   */
  apiBaseUrl: 'http://localhost:8000/api/v1',

  /**
   * Request timeout in milliseconds
   */
  requestTimeout: 30000,
} as const;

/**
 * Idle Detection Configuration
 */
export const IDLE_CONFIG = {
  /**
   * Idle detection threshold in seconds
   * Chrome Idle API will fire after this many seconds of inactivity
   */
  THRESHOLD_SECONDS: 60,

  /**
   * Minimum idle duration in seconds to be considered valid
   * Idle sessions shorter than this will be discarded
   */
  MIN_DURATION_SECONDS: 60,
} as const;

/**
 * Synchronization Configuration
 */
export const SYNC_CONFIG = {
  /**
   * Sync interval in milliseconds
   * How often to check for pending sessions to upload
   */
  INTERVAL_MS: 60 * 1000, // 60 seconds

  /**
   * Batch size for session uploads
   * Maximum number of sessions per API request
   */
  BATCH_SIZE: 50,
} as const;

/**
 * Queue Configuration
 */
export const QUEUE_CONFIG = {
  /**
   * Maximum activity queue size
   * Maximum number of activities to store locally
   */
  MAX_ACTIVITY_SIZE: 1000,

  /**
   * Maximum session queue size
   * Maximum number of completed sessions to store locally
   */
  MAX_SESSION_SIZE: 1000,

  /**
   * Maximum idle queue size
   * Maximum number of idle sessions to store locally
   */
  MAX_IDLE_SIZE: 1000,
} as const;

/**
 * Alert Configuration
 * Productivity alert thresholds and intervals
 */
export const ALERT_CONFIG = {
  /**
   * Long inactivity threshold (minutes)
   */
  longInactivityMinutes: 10,

  /**
   * Distraction alert evaluation window (minutes)
   */
  distractionWindowMinutes: 30,

  /**
   * Distraction alert minimum active time (minutes)
   */
  distractionMinActiveMinutes: 10,

  /**
   * Distraction alert non-productive percentage threshold
   */
  distractionNonProductivePercentage: 60,

  /**
   * Break reminder consecutive productive work threshold (minutes)
   */
  breakProductiveMinutes: 90,

  /**
   * Alert evaluation interval (minutes)
   * How often to evaluate distraction and break reminder alerts
   */
  evaluationIntervalMinutes: 5,

  /**
   * Cooldowns (milliseconds)
   */
  distractionCooldownMs: 60 * 60 * 1000, // 60 minutes
  breakCooldownMs: 30 * 60 * 1000, // 30 minutes
} as const;
