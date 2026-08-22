/**
 * Centralized Insight Service
 * Deterministic rules for generating productivity insights
 */

// ============================================================================
// THRESHOLDS
// ============================================================================

export const INSIGHT_THRESHOLDS = {
  // Percentage point changes
  PRODUCTIVITY_DECLINE_SIGNIFICANT: 5, // 5 percentage points
  PRODUCTIVITY_DECLINE_MAJOR: 10, // 10 percentage points
  FOCUS_DECLINE_SIGNIFICANT: 5, // 5 percentage points
  FOCUS_DECLINE_MAJOR: 10, // 10 percentage points
  
  // Time changes (in seconds)
  TIME_CHANGE_SIGNIFICANT: 15 * 60, // 15 minutes
  TIME_CHANGE_MAJOR: 30 * 60, // 30 minutes
  
  // Absolute time thresholds (in seconds)
  IDLE_TIME_HIGH: 60 * 60, // 1 hour
  IDLE_TIME_VERY_HIGH: 2 * 60 * 60, // 2 hours
  
  // Productivity thresholds (percentage)
  PRODUCTIVITY_LOW: 50,
  PRODUCTIVITY_GOOD: 75,
  PRODUCTIVITY_EXCELLENT: 85,
  
  // Focus score thresholds (percentage)
  FOCUS_LOW: 50,
  FOCUS_GOOD: 75,
  FOCUS_EXCELLENT: 85,
  
  // Hourly analysis
  MIN_HOURS_FOR_PATTERN: 2, // Minimum hours with data to identify patterns
} as const;

// ============================================================================
// METRIC DIRECTION RULES
// ============================================================================

export type MetricDirection = 'positive' | 'negative' | 'neutral';

export interface MetricDirectionRule {
  increaseIsPositive: boolean;
  decreaseIsPositive: boolean;
}

export const METRIC_DIRECTION_RULES: Record<string, MetricDirectionRule> = {
  productive_time: { increaseIsPositive: true, decreaseIsPositive: false },
  productivity: { increaseIsPositive: true, decreaseIsPositive: false },
  focus_score: { increaseIsPositive: true, decreaseIsPositive: false },
  non_productive_time: { increaseIsPositive: false, decreaseIsPositive: true },
  idle_time: { increaseIsPositive: false, decreaseIsPositive: true },
  active_time: { increaseIsPositive: false, decreaseIsPositive: false }, // Neutral
};

export function getMetricDirection(metricName: string, delta: number): MetricDirection {
  const rule = METRIC_DIRECTION_RULES[metricName];
  if (!rule) return 'neutral';
  
  if (delta > 0) return rule.increaseIsPositive ? 'positive' : 'negative';
  if (delta < 0) return rule.decreaseIsPositive ? 'positive' : 'negative';
  return 'neutral';
}

// ============================================================================
// DELTA FORMATTING
// ============================================================================

export function formatDurationDelta(seconds: number): string {
  const absSeconds = Math.abs(seconds);
  const hours = Math.floor(absSeconds / 3600);
  const minutes = Math.floor((absSeconds % 3600) / 60);
  
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatPercentagePointDelta(delta: number): string {
  const absDelta = Math.abs(delta);
  return `${absDelta} percentage points`;
}

export function formatRelativePercentageChange(current: number, previous: number): string {
  if (previous === 0) return 'N/A';
  const change = ((current - previous) / previous) * 100;
  return `${Math.abs(change).toFixed(0)}%`;
}

export function formatMetricDelta(metricName: string, delta: number): string {
  if (metricName === 'focus_score' || metricName === 'productivity') {
    return formatPercentagePointDelta(delta);
  }
  return formatDurationDelta(delta);
}

// ============================================================================
// HOURLY ANALYSIS
// ============================================================================

export interface HourlyPattern {
  peakHours: number[];
  lowestHours: number[];
  peakRange: { start: number; end: number; avg: number } | null;
  lowestRange: { start: number; end: number; avg: number } | null;
}

export function analyzeHourlyPatterns(hourlyData: any[]): HourlyPattern {
  if (!hourlyData || hourlyData.length === 0) {
    return { peakHours: [], lowestHours: [], peakRange: null, lowestRange: null };
  }

  // Filter hours with meaningful activity
  const hoursWithData = hourlyData.filter((h: any) => h.active_time_seconds > 0);
  
  if (hoursWithData.length < INSIGHT_THRESHOLDS.MIN_HOURS_FOR_PATTERN) {
    return { peakHours: [], lowestHours: [], peakRange: null, lowestRange: null };
  }

  // Sort by productivity score
  const sortedByProductivity = [...hoursWithData].sort((a: any, b: any) => b.productivity_score - a.productivity_score);
  
  // Get top 3 peak hours
  const peakHours = sortedByProductivity.slice(0, 3).map((h: any) => h.hour);
  
  // Get bottom 3 lowest hours
  const lowestHours = sortedByProductivity.slice(-3).reverse().map((h: any) => h.hour);

  // Find contiguous peak range
  const peakRange = findContiguousRange(sortedByProductivity, true);
  
  // Find contiguous lowest range
  const lowestRange = findContiguousRange(sortedByProductivity, false);

  return { peakHours, lowestHours, peakRange, lowestRange };
}

function findContiguousRange(sortedHours: any[], isPeak: boolean): { start: number; end: number; avg: number } | null {
  const threshold = isPeak ? INSIGHT_THRESHOLDS.PRODUCTIVITY_EXCELLENT : INSIGHT_THRESHOLDS.PRODUCTIVITY_LOW;
  const hoursByTime = [...sortedHours].sort((a: any, b: any) => a.hour - b.hour);
  
  let bestRange: { start: number; end: number; avg: number } | null = null;
  let currentRange: { start: number; end: number; hours: any[] } | null = null;

  for (let i = 0; i < hoursByTime.length; i++) {
    const hour = hoursByTime[i];
    const meetsThreshold = isPeak ? hour.productivity_score >= threshold : hour.productivity_score <= threshold;

    if (meetsThreshold) {
      if (!currentRange) {
        currentRange = { start: hour.hour, end: hour.hour, hours: [hour] };
      } else if (hour.hour === currentRange.end + 1) {
        currentRange.end = hour.hour;
        currentRange.hours.push(hour);
      } else {
        // Check if current range is better
        if (currentRange.hours.length >= 2) {
          const avg = currentRange.hours.reduce((sum: number, h: any) => sum + h.productivity_score, 0) / currentRange.hours.length;
          if (!bestRange || (isPeak ? avg > bestRange.avg : avg < bestRange.avg)) {
            bestRange = { start: currentRange.start, end: currentRange.end, avg };
          }
        }
        currentRange = { start: hour.hour, end: hour.hour, hours: [hour] };
      }
    } else {
      if (currentRange && currentRange.hours.length >= 2) {
        const avg = currentRange.hours.reduce((sum: number, h: any) => sum + h.productivity_score, 0) / currentRange.hours.length;
        if (!bestRange || (isPeak ? avg > bestRange.avg : avg < bestRange.avg)) {
          bestRange = { start: currentRange.start, end: currentRange.end, avg };
        }
      }
      currentRange = null;
    }
  }

  // Check final range
  if (currentRange && currentRange.hours.length >= 2) {
    const avg = currentRange.hours.reduce((sum: number, h: any) => sum + h.productivity_score, 0) / currentRange.hours.length;
    if (!bestRange || (isPeak ? avg > bestRange.avg : avg < bestRange.avg)) {
      bestRange = { start: currentRange.start, end: currentRange.end, avg };
    }
  }

  return bestRange;
}

export function formatHour(hour: number): string {
  if (hour === 0) return '12 AM';
  if (hour === 12) return '12 PM';
  if (hour < 12) return `${hour} AM`;
  return `${hour - 12} PM`;
}

export function formatHourRange(startHour: number, endHour: number): string {
  return `${formatHour(startHour)} – ${formatHour(endHour)}`;
}

// ============================================================================
// PERFORMANCE CHANGE ANALYSIS
// ============================================================================

export interface ChangeFactor {
  type: string;
  label: string;
  value: number;
  delta: number;
  direction: MetricDirection;
  description: string;
}

export interface PerformanceChangeAnalysis {
  overallChange: number;
  overallDirection: MetricDirection;
  summary: string;
  factors: ChangeFactor[];
  peakRange: { start: number; end: number; avg: number } | null;
  lowestRange: { start: number; end: number; avg: number } | null;
}

export function analyzePerformanceChange(
  currentSummary: any,
  previousSummary: any,
  hourlyData: any[]
): PerformanceChangeAnalysis {
  if (!currentSummary || !previousSummary) {
    return {
      overallChange: 0,
      overallDirection: 'neutral',
      summary: 'Insufficient data for analysis.',
      factors: [],
      peakRange: null,
      lowestRange: null,
    };
  }

  const currentProductivity = currentSummary.productivity?.productive?.percentage || 0;
  const prevProductivity = previousSummary.productivity?.productive?.percentage || 0;
  const productivityDelta = currentProductivity - prevProductivity;

  const currentMetrics = currentSummary.metrics;
  const prevMetrics = previousSummary.metrics;

  const productiveTimeDelta = (currentMetrics?.productive_time || 0) - (prevMetrics?.productive_time || 0);
  const nonProductiveTimeDelta = (currentMetrics?.non_productive_time || 0) - (prevMetrics?.non_productive_time || 0);
  const idleTimeDelta = (currentMetrics?.idle_time || 0) - (prevMetrics?.idle_time || 0);
  const focusScoreDelta = (currentSummary.focus_score?.score || 0) - (previousSummary.focus_score?.score || 0);

  const factors: ChangeFactor[] = [];

  // Productive time change
  if (Math.abs(productiveTimeDelta) >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
    factors.push({
      type: 'productive_time',
      label: 'Productive time',
      value: productiveTimeDelta,
      delta: productiveTimeDelta,
      direction: getMetricDirection('productive_time', productiveTimeDelta),
      description: `Productive time ${productiveTimeDelta > 0 ? 'increased' : 'decreased'} by ${formatDurationDelta(productiveTimeDelta)}.`,
    });
  }

  // Non-productive time change
  if (Math.abs(nonProductiveTimeDelta) >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
    factors.push({
      type: 'non_productive_time',
      label: 'Non-productive time',
      value: nonProductiveTimeDelta,
      delta: nonProductiveTimeDelta,
      direction: getMetricDirection('non_productive_time', nonProductiveTimeDelta),
      description: `Non-productive time ${nonProductiveTimeDelta > 0 ? 'increased' : 'decreased'} by ${formatDurationDelta(nonProductiveTimeDelta)}.`,
    });
  }

  // Idle time change
  if (Math.abs(idleTimeDelta) >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
    factors.push({
      type: 'idle_time',
      label: 'Idle time',
      value: idleTimeDelta,
      delta: idleTimeDelta,
      direction: getMetricDirection('idle_time', idleTimeDelta),
      description: `Idle time ${idleTimeDelta > 0 ? 'increased' : 'decreased'} by ${formatDurationDelta(idleTimeDelta)}.`,
    });
  }

  // Focus score change
  if (Math.abs(focusScoreDelta) >= INSIGHT_THRESHOLDS.FOCUS_DECLINE_SIGNIFICANT) {
    factors.push({
      type: 'focus_score',
      label: 'Focus score',
      value: focusScoreDelta,
      delta: focusScoreDelta,
      direction: getMetricDirection('focus_score', focusScoreDelta),
      description: `Focus score ${focusScoreDelta > 0 ? 'increased' : 'decreased'} by ${formatPercentagePointDelta(focusScoreDelta)}.`,
    });
  }

  // Hourly patterns
  const hourlyPatterns = analyzeHourlyPatterns(hourlyData);
  
  // Generate summary
  let summary = '';
  if (Math.abs(productivityDelta) < INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_SIGNIFICANT) {
    summary = 'Your productivity remained relatively stable compared with the previous period.';
  } else if (productivityDelta > 0) {
    summary = `Your productivity improved by ${formatPercentagePointDelta(productivityDelta)} compared with the previous period.`;
  } else {
    summary = `Your productivity decreased by ${formatPercentagePointDelta(Math.abs(productivityDelta))} compared with the previous period.`;
  }

  return {
    overallChange: productivityDelta,
    overallDirection: getMetricDirection('productivity', productivityDelta),
    summary,
    factors,
    peakRange: hourlyPatterns.peakRange,
    lowestRange: hourlyPatterns.lowestRange,
  };
}

// ============================================================================
// IMPROVEMENT AREAS
// ============================================================================

export interface ImprovementArea {
  type: string;
  title: string;
  description: string;
  severity: 'high' | 'medium' | 'low';
}

export function identifyImprovementAreas(
  currentSummary: any,
  previousSummary: any,
  hourlyData: any[]
): ImprovementArea[] {
  const areas: ImprovementArea[] = [];

  if (!currentSummary) {
    return areas;
  }

  const currentProductivity = currentSummary.productivity?.productive?.percentage || 0;
  const currentMetrics = currentSummary.metrics;
  const currentFocusScore = currentSummary.focus_score?.score || 0;

  // Productivity decline
  if (previousSummary) {
    const prevProductivity = previousSummary.productivity?.productive?.percentage || 0;
    const productivityDelta = currentProductivity - prevProductivity;

    if (productivityDelta <= -INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_MAJOR) {
      areas.push({
        type: 'productivity_decline',
        title: 'Productivity Declined Significantly',
        description: `Your productivity decreased by ${formatPercentagePointDelta(Math.abs(productivityDelta))} compared with the previous period.`,
        severity: 'high',
      });
    } else if (productivityDelta <= -INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_SIGNIFICANT) {
      areas.push({
        type: 'productivity_decline',
        title: 'Productivity Declined',
        description: `Your productivity decreased by ${formatPercentagePointDelta(Math.abs(productivityDelta))} compared with the previous period.`,
        severity: 'medium',
      });
    }
  }

  // Non-productive time increase
  if (previousSummary) {
    const prevMetrics = previousSummary.metrics;
    const nonProductiveDelta = (currentMetrics?.non_productive_time || 0) - (prevMetrics?.non_productive_time || 0);

    if (nonProductiveDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_MAJOR) {
      areas.push({
        type: 'non_productive_increase',
        title: 'Non-Productive Time Increased',
        description: `Non-productive time increased by ${formatDurationDelta(nonProductiveDelta)}. Review the categories contributing to this increase.`,
        severity: 'high',
      });
    } else if (nonProductiveDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
      areas.push({
        type: 'non_productive_increase',
        title: 'Non-Productive Time Increased',
        description: `Non-productive time increased by ${formatDurationDelta(nonProductiveDelta)}.`,
        severity: 'medium',
      });
    }
  }

  // Idle time increase
  if (previousSummary) {
    const prevMetrics = previousSummary.metrics;
    const idleDelta = (currentMetrics?.idle_time || 0) - (prevMetrics?.idle_time || 0);

    if (idleDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_MAJOR) {
      areas.push({
        type: 'idle_increase',
        title: 'Idle Time Increased',
        description: `Idle time increased by ${formatDurationDelta(idleDelta)}. Consider reviewing your break patterns.`,
        severity: 'high',
      });
    } else if (idleDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
      areas.push({
        type: 'idle_increase',
        title: 'Idle Time Increased',
        description: `Idle time increased by ${formatDurationDelta(idleDelta)}.`,
        severity: 'medium',
      });
    }
  }

  // High absolute idle time
  const currentIdleTime = currentMetrics?.idle_time || 0;
  if (currentIdleTime >= INSIGHT_THRESHOLDS.IDLE_TIME_VERY_HIGH) {
    areas.push({
      type: 'idle_high',
      title: 'High Idle Time',
      description: `Your total idle time of ${formatDurationDelta(currentIdleTime)} is significantly high.`,
      severity: 'high',
    });
  } else if (currentIdleTime >= INSIGHT_THRESHOLDS.IDLE_TIME_HIGH) {
    areas.push({
      type: 'idle_high',
      title: 'Elevated Idle Time',
      description: `Your idle time of ${formatDurationDelta(currentIdleTime)} is elevated.`,
      severity: 'low',
    });
  }

  // Focus score decline
  if (previousSummary) {
    const prevFocusScore = previousSummary.focus_score?.score || 0;
    const focusDelta = currentFocusScore - prevFocusScore;

    if (focusDelta <= -INSIGHT_THRESHOLDS.FOCUS_DECLINE_MAJOR) {
      areas.push({
        type: 'focus_decline',
        title: 'Focus Score Declined Significantly',
        description: `Your focus score decreased by ${formatPercentagePointDelta(Math.abs(focusDelta))}.`,
        severity: 'high',
      });
    } else if (focusDelta <= -INSIGHT_THRESHOLDS.FOCUS_DECLINE_SIGNIFICANT) {
      areas.push({
        type: 'focus_decline',
        title: 'Focus Score Declined',
        description: `Your focus score decreased by ${formatPercentagePointDelta(Math.abs(focusDelta))}.`,
        severity: 'medium',
      });
    }
  }

  // Low productivity hours
  if (hourlyData && hourlyData.length > 0) {
    const hoursWithData = hourlyData.filter((h: any) => h.active_time_seconds > 0);
    const lowProductivityHours = hoursWithData.filter((h: any) => h.productivity_score < INSIGHT_THRESHOLDS.PRODUCTIVITY_LOW);

    if (lowProductivityHours.length >= 3) {
      areas.push({
        type: 'low_productivity_hours',
        title: 'Multiple Low-Productivity Hours',
        description: `You have ${lowProductivityHours.length} hours with productivity below ${INSIGHT_THRESHOLDS.PRODUCTIVITY_LOW}%. Consider scheduling demanding tasks during your peak productivity periods.`,
        severity: 'medium',
      });
    }
  }

  return areas;
}

// ============================================================================
// STRENGTHS
// ============================================================================

export interface Strength {
  type: string;
  title: string;
  description: string;
}

export function identifyStrengths(
  currentSummary: any,
  previousSummary: any,
  hourlyData: any[]
): Strength[] {
  const strengths: Strength[] = [];

  if (!currentSummary) {
    return strengths;
  }

  const currentProductivity = currentSummary.productivity?.productive?.percentage || 0;
  const currentMetrics = currentSummary.metrics;
  const currentFocusScore = currentSummary.focus_score?.score || 0;

  // Productivity improvement
  if (previousSummary) {
    const prevProductivity = previousSummary.productivity?.productive?.percentage || 0;
    const productivityDelta = currentProductivity - prevProductivity;

    if (productivityDelta >= INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_MAJOR) {
      strengths.push({
        type: 'productivity_improvement',
        title: 'Productivity Improved Significantly',
        description: `Your productivity increased by ${formatPercentagePointDelta(productivityDelta)}.`,
      });
    } else if (productivityDelta >= INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_SIGNIFICANT) {
      strengths.push({
        type: 'productivity_improvement',
        title: 'Productivity Improved',
        description: `Your productivity increased by ${formatPercentagePointDelta(productivityDelta)}.`,
      });
    }
  }

  // Focus score improvement
  if (previousSummary) {
    const prevFocusScore = previousSummary.focus_score?.score || 0;
    const focusDelta = currentFocusScore - prevFocusScore;

    if (focusDelta >= INSIGHT_THRESHOLDS.FOCUS_DECLINE_MAJOR) {
      strengths.push({
        type: 'focus_improvement',
        title: 'Focus Score Improved Significantly',
        description: `Your focus score increased by ${formatPercentagePointDelta(focusDelta)}.`,
      });
    } else if (focusDelta >= INSIGHT_THRESHOLDS.FOCUS_DECLINE_SIGNIFICANT) {
      strengths.push({
        type: 'focus_improvement',
        title: 'Focus Score Improved',
        description: `Your focus score increased by ${formatPercentagePointDelta(focusDelta)}.`,
      });
    }
  }

  // Idle time decrease
  if (previousSummary) {
    const prevMetrics = previousSummary.metrics;
    const idleDelta = (currentMetrics?.idle_time || 0) - (prevMetrics?.idle_time || 0);

    if (idleDelta <= -INSIGHT_THRESHOLDS.TIME_CHANGE_MAJOR) {
      strengths.push({
        type: 'idle_decrease',
        title: 'Idle Time Decreased Significantly',
        description: `Idle time decreased by ${formatDurationDelta(Math.abs(idleDelta))}.`,
      });
    } else if (idleDelta <= -INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
      strengths.push({
        type: 'idle_decrease',
        title: 'Idle Time Decreased',
        description: `Idle time decreased by ${formatDurationDelta(Math.abs(idleDelta))}.`,
      });
    }
  }

  // Productive time increase
  if (previousSummary) {
    const prevMetrics = previousSummary.metrics;
    const productiveDelta = (currentMetrics?.productive_time || 0) - (prevMetrics?.productive_time || 0);

    if (productiveDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_MAJOR) {
      strengths.push({
        type: 'productive_increase',
        title: 'Productive Time Increased Significantly',
        description: `Productive time increased by ${formatDurationDelta(productiveDelta)}.`,
      });
    } else if (productiveDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
      strengths.push({
        type: 'productive_increase',
        title: 'Productive Time Increased',
        description: `Productive time increased by ${formatDurationDelta(productiveDelta)}.`,
      });
    }
  }

  // Strong productive hours
  if (hourlyData && hourlyData.length > 0) {
    const hoursWithData = hourlyData.filter((h: any) => h.active_time_seconds > 0);
    const highProductivityHours = hoursWithData.filter((h: any) => h.productivity_score >= INSIGHT_THRESHOLDS.PRODUCTIVITY_EXCELLENT);

    if (highProductivityHours.length >= 3) {
      strengths.push({
        type: 'strong_hours',
        title: 'Multiple High-Productivity Hours',
        description: `You have ${highProductivityHours.length} hours with productivity above ${INSIGHT_THRESHOLDS.PRODUCTIVITY_EXCELLENT}%.`,
      });
    }
  }

  // High overall productivity
  if (currentProductivity >= INSIGHT_THRESHOLDS.PRODUCTIVITY_EXCELLENT) {
    strengths.push({
      type: 'high_productivity',
      title: 'Excellent Overall Productivity',
      description: `Your overall productivity is ${Math.round(currentProductivity)}%.`,
    });
  } else if (currentProductivity >= INSIGHT_THRESHOLDS.PRODUCTIVITY_GOOD) {
    strengths.push({
      type: 'high_productivity',
      title: 'Good Overall Productivity',
      description: `Your overall productivity is ${Math.round(currentProductivity)}%.`,
    });
  }

  return strengths;
}

// ============================================================================
// RECOMMENDATIONS
// ============================================================================

export interface Recommendation {
  icon: string;
  title: string;
  description: string;
}

export function generateRecommendations(
  currentSummary: any,
  previousSummary: any,
  hourlyData: any[]
): Recommendation[] {
  const recommendations: Recommendation[] = [];

  if (!currentSummary) {
    return recommendations;
  }

  const currentProductivity = currentSummary.productivity?.productive?.percentage || 0;
  const currentMetrics = currentSummary.metrics;
  const currentFocusScore = currentSummary.focus_score?.score || 0;

  // Peak hours recommendation
  if (hourlyData && hourlyData.length > 0) {
    const hourlyPatterns = analyzeHourlyPatterns(hourlyData);
    
    if (hourlyPatterns.peakRange && hourlyPatterns.peakRange.avg >= INSIGHT_THRESHOLDS.PRODUCTIVITY_GOOD) {
      recommendations.push({
        icon: 'target',
        title: 'Schedule High-Priority Work During Peak Hours',
        description: `Your productivity is consistently highest between ${formatHourRange(hourlyPatterns.peakRange.start, hourlyPatterns.peakRange.end)}. Consider scheduling your most demanding tasks during this period.`,
      });
    }
  }

  // Non-productive time recommendation
  if (previousSummary) {
    const prevMetrics = previousSummary.metrics;
    const nonProductiveDelta = (currentMetrics?.non_productive_time || 0) - (prevMetrics?.non_productive_time || 0);

    if (nonProductiveDelta >= INSIGHT_THRESHOLDS.TIME_CHANGE_SIGNIFICANT) {
      recommendations.push({
        icon: 'alert',
        title: 'Review Non-Productive Activity',
        description: `Non-productive time increased by ${formatDurationDelta(nonProductiveDelta)}. Review the categories contributing to this increase.`,
      });
    }
  }

  // Idle time recommendation
  if ((currentMetrics?.idle_time || 0) >= INSIGHT_THRESHOLDS.IDLE_TIME_HIGH) {
    recommendations.push({
      icon: 'clock',
      title: 'Review Break Patterns',
      description: `Your idle time is elevated. Consider reviewing your work schedule and break patterns.`,
    });
  }

  // Low productivity recommendation
  if (currentProductivity < INSIGHT_THRESHOLDS.PRODUCTIVITY_LOW) {
    recommendations.push({
      icon: 'trending-up',
      title: 'Focus on Reducing Distractions',
      description: `Your productivity is below ${INSIGHT_THRESHOLDS.PRODUCTIVITY_LOW}%. Identify and minimize distractions during work hours.`,
    });
  }

  // Focus score recommendation
  if (currentFocusScore < INSIGHT_THRESHOLDS.FOCUS_LOW) {
    recommendations.push({
      icon: 'target',
      title: 'Improve Focus Environment',
      description: `Your focus score is low. Consider optimizing your work environment by reducing interruptions.`,
    });
  }

  // Productivity decline recommendation
  if (previousSummary) {
    const prevProductivity = previousSummary.productivity?.productive?.percentage || 0;
    const productivityDelta = currentProductivity - prevProductivity;

    if (productivityDelta <= -INSIGHT_THRESHOLDS.PRODUCTIVITY_DECLINE_MAJOR) {
      recommendations.push({
        icon: 'lightbulb',
        title: 'Analyze Recent Changes',
        description: `Your productivity has declined significantly. Review any recent changes to your work environment or habits.`,
      });
    }
  }

  // Positive reinforcement
  if (currentProductivity >= INSIGHT_THRESHOLDS.PRODUCTIVITY_EXCELLENT) {
    recommendations.push({
      icon: 'trending-up',
      title: 'Maintain Your Current Routine',
      description: `Your productivity is excellent. Continue with your current work patterns.`,
    });
  }

  // If no specific recommendations, provide general advice
  if (recommendations.length === 0) {
    recommendations.push({
      icon: 'lightbulb',
      title: 'Continue Monitoring Your Patterns',
      description: `Your performance is stable. Continue monitoring your productivity patterns to identify opportunities for optimization.`,
    });
  }

  return recommendations;
}
