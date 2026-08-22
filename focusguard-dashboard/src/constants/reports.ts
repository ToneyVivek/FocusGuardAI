/**
 * Reports Constants
 * Thresholds and configuration for report analysis
 */

export const REPORT_THRESHOLDS = {
  // Productivity change thresholds (percentage)
  PRODUCTIVITY_SIGNIFICANT_CHANGE: 5, // 5% change is considered significant
  PRODUCTIVITY_MAJOR_CHANGE: 10, // 10% change is major
  
  // Focus score change thresholds (percentage)
  FOCUS_SIGNIFICANT_CHANGE: 5,
  FOCUS_MAJOR_CHANGE: 10,
  
  // Time change thresholds (minutes)
  TIME_SIGNIFICANT_CHANGE: 15, // 15 minutes is significant
  TIME_MAJOR_CHANGE: 30, // 30 minutes is major
  
  // Idle time thresholds (minutes)
  IDLE_HIGH_THRESHOLD: 60, // More than 60 minutes idle is high
  IDLE_VERY_HIGH_THRESHOLD: 120, // More than 120 minutes is very high
  
  // Productivity thresholds (percentage)
  PRODUCTIVITY_LOW_THRESHOLD: 50, // Below 50% is low
  PRODUCTIVITY_GOOD_THRESHOLD: 75, // Above 75% is good
  PRODUCTIVITY_EXCELLENT_THRESHOLD: 85, // Above 85% is excellent
  
  // Focus score thresholds (percentage)
  FOCUS_LOW_THRESHOLD: 50,
  FOCUS_GOOD_THRESHOLD: 75,
  FOCUS_EXCELLENT_THRESHOLD: 85,
} as const;
