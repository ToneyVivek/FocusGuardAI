/**
 * AnalyticsKPICards Component
 * Displays KPI cards for analytics dashboard with period comparison
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Clock, TrendingUp, Pause, Percent, Activity, BarChart3 } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { StatCard } from '../dashboard/StatCard';
import type { DateRange } from './DateRangeFilter';
import { getDateRangeParams } from './DateRangeFilter';
import { getPreviousPeriodDates } from '../../utils/dateUtils';

interface AnalyticsKPICardsProps {
  dateRange: DateRange;
  customStartDate?: string;
  customEndDate?: string;
}

export const AnalyticsKPICards: React.FC<AnalyticsKPICardsProps> = ({
  dateRange,
  customStartDate,
  customEndDate,
}) => {
  const { start_date, end_date } = getDateRangeParams(dateRange, customStartDate, customEndDate);

  // Fetch current period data
  const { data: summary, isLoading } = useQuery({
    queryKey: ['analytics', 'summary', dateRange, customStartDate, customEndDate],
    queryFn: () => dashboardService.getUserSummary(start_date, end_date),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data for comparison
  const { data: previousSummary } = useQuery({
    queryKey: ['analytics', 'summary', 'previous', dateRange, customStartDate, customEndDate],
    queryFn: () => {
      if (!start_date || !end_date) return null;
      const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(start_date, end_date);
      return dashboardService.getUserSummary(prevStart, prevEnd);
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!start_date && !!end_date,
  });

  const metrics = summary?.metrics;
  const focusScore = summary?.focus_score;
  const previousMetrics = previousSummary?.metrics;
  const previousFocusScore = previousSummary?.focus_score;

  // Calculate change for percentage metrics (Productivity, Focus Score)
  const calculatePercentageChange = (current: number, previous: number): { value: string; direction: 'up' | 'down' | 'neutral' } => {
    if (!previous || previous === 0) return { value: '-', direction: 'neutral' };
    const diff = current - previous;
    if (Math.abs(diff) < 0.1) return { value: '0 pp', direction: 'neutral' };
    const sign = diff > 0 ? '+' : '-';
    return { value: `${sign}${Math.abs(diff).toFixed(1)} pp`, direction: diff > 0 ? 'up' : 'down' };
  };

  // Calculate change for duration metrics (Active Time, Productive Time, Non-Productive Time, Idle Time)
  const calculateDurationChange = (current: number, previous: number, isIdleTime: boolean = false): { value: string; direction: 'up' | 'down' | 'neutral' } => {
    if (!previous || previous === 0) return { value: '-', direction: 'neutral' };
    const diff = current - previous;
    if (Math.abs(diff) < 60) return { value: '0', direction: 'neutral' };
    
    const hours = Math.floor(Math.abs(diff) / 3600);
    const minutes = Math.floor((Math.abs(diff) % 3600) / 60);
    let value = '';
    if (hours > 0 && minutes > 0) {
      value = `${hours}h ${minutes}m`;
    } else if (hours > 0) {
      value = `${hours}h`;
    } else {
      value = `${minutes}m`;
    }
    
    const sign = diff > 0 ? '+' : '-';
    // For Idle Time: decrease = positive (improvement), increase = negative (decline)
    if (isIdleTime) {
      return { value: `${sign}${value}`, direction: diff < 0 ? 'up' : 'down' };
    }
    return { value: `${sign}${value}`, direction: diff > 0 ? 'up' : 'down' };
  };

  const focusScoreChange = calculatePercentageChange(focusScore?.score || 0, previousFocusScore?.score || 0);
  const activeTimeChange = calculateDurationChange(
    (metrics?.productive_time || 0) + (metrics?.neutral_time || 0) + (metrics?.non_productive_time || 0),
    (previousMetrics?.productive_time || 0) + (previousMetrics?.neutral_time || 0) + (previousMetrics?.non_productive_time || 0)
  );
  const productiveTimeChange = calculateDurationChange(metrics?.productive_time || 0, previousMetrics?.productive_time || 0);
  const nonProductiveTimeChange = calculateDurationChange(metrics?.non_productive_time || 0, previousMetrics?.non_productive_time || 0);
  const idleTimeChange = calculateDurationChange(metrics?.idle_time || 0, previousMetrics?.idle_time || 0, true);

  // Format time in hours and minutes
  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0s';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    
    if (hours > 0) {
      if (minutes > 0) {
        return `${hours}h ${minutes}m`;
      }
      return `${hours}h`;
    }
    if (minutes > 0) {
      if (remainingSeconds > 0) {
        return `${minutes}m ${remainingSeconds}s`;
      }
      return `${minutes}m`;
    }
    return `${remainingSeconds}s`;
  };

  // Calculate average session duration
  const averageSessionDuration = metrics?.completed_sessions && metrics.completed_sessions > 0
    ? Math.round((metrics.productive_time + metrics.neutral_time + metrics.non_productive_time) / metrics.completed_sessions)
    : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
      {/* Total Sessions */}
      <StatCard
        title="Total Sessions"
        value={metrics?.completed_sessions ?? 0}
        icon={Activity}
        isLoading={isLoading}
      />

      {/* Active Time */}
      <StatCard
        title="Active Time"
        value={metrics ? formatTime(metrics.productive_time + metrics.neutral_time + metrics.non_productive_time) : '--'}
        icon={Clock}
        change={activeTimeChange.value}
        changeDirection={activeTimeChange.direction}
        isLoading={isLoading}
      />

      {/* Idle Time */}
      <StatCard
        title="Idle Time"
        value={metrics ? formatTime(metrics.idle_time) : '--'}
        icon={Pause}
        change={idleTimeChange.value}
        changeDirection={idleTimeChange.direction}
        isLoading={isLoading}
      />

      {/* Productive Time */}
      <StatCard
        title="Productive Time"
        value={metrics ? formatTime(metrics.productive_time) : '--'}
        icon={TrendingUp}
        change={productiveTimeChange.value}
        changeDirection={productiveTimeChange.direction}
        isLoading={isLoading}
      />

      {/* Non-Productive Time */}
      <StatCard
        title="Non-Productive Time"
        value={metrics ? formatTime(metrics.non_productive_time) : '--'}
        icon={BarChart3}
        change={nonProductiveTimeChange.value}
        changeDirection={nonProductiveTimeChange.direction}
        isLoading={isLoading}
      />

      {/* Focus Score */}
      <StatCard
        title="Focus Score"
        value={focusScore ? `${Math.round(focusScore.score)}%` : '--'}
        icon={Percent}
        change={focusScoreChange.value}
        changeDirection={focusScoreChange.direction}
        isLoading={isLoading}
      />

      {/* Average Session Duration */}
      <StatCard
        title="Avg Session Duration"
        value={averageSessionDuration > 0 ? formatTime(averageSessionDuration) : '--'}
        icon={Clock}
        isLoading={isLoading}
      />
    </div>
  );
};
