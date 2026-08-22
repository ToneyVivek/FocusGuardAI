/**
 * PerformanceOverview Component
 * Displays performance metrics with comparison to previous period
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, Minus, Clock, Pause, Percent, Activity, BarChart3 } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getPreviousPeriodDates } from '../../utils/dateUtils';

interface PerformanceOverviewProps {
  startDate?: string;
  endDate?: string;
}

interface MetricChange {
  value: number;
  percentage: number;
  direction: 'up' | 'down' | 'same';
}

export const PerformanceOverview: React.FC<PerformanceOverviewProps> = ({ startDate, endDate }) => {
  // Calculate previous period dates
  const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(startDate || '', endDate || '');

  // Fetch current period data
  const { data: currentSummary, isLoading: currentLoading } = useQuery({
    queryKey: ['report', 'performance-overview', 'current', startDate, endDate],
    queryFn: () => dashboardService.getUserSummary(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data
  const { data: prevSummary, isLoading: prevLoading } = useQuery({
    queryKey: ['report', 'performance-overview', 'previous', prevStart, prevEnd],
    queryFn: () => dashboardService.getUserSummary(prevStart, prevEnd),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = currentLoading || prevLoading;

  const calculateChange = (current: number, previous: number): MetricChange => {
    if (previous === 0) {
      return { value: current, percentage: current > 0 ? 100 : 0, direction: current > 0 ? 'up' : 'same' };
    }
    const value = current - previous;
    const percentage = ((current - previous) / previous) * 100;
    let direction: 'up' | 'down' | 'same' = 'same';
    if (percentage > 0.1) direction = 'up';
    else if (percentage < -0.1) direction = 'down';
    return { value, percentage, direction };
  };

  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const formatChange = (change: MetricChange, isTime: boolean = false): string => {
    if (change.direction === 'same') return '';
    const sign = change.direction === 'up' ? '↑' : '↓';
    if (isTime) {
      return `${sign} ${formatTime(Math.abs(change.value))}`;
    }
    return `${sign} ${Math.abs(change.percentage).toFixed(0)}%`;
  };

  const getChangeColor = (direction: 'up' | 'down' | 'same', isPositiveGood: boolean = true): string => {
    if (direction === 'same') return 'text-gray-400';
    const isGood = isPositiveGood ? direction === 'up' : direction === 'down';
    return isGood ? 'text-green-600' : 'text-red-600';
  };

  const getChangeIcon = (direction: 'up' | 'down' | 'same', isPositiveGood: boolean = true) => {
    if (direction === 'same') return <Minus size={14} className="text-gray-400" />;
    const isGood = isPositiveGood ? direction === 'up' : direction === 'down';
    return isGood ? <TrendingUp size={14} className="text-green-600" /> : <TrendingDown size={14} className="text-red-600" />;
  };

  const currentMetrics = currentSummary?.metrics;
  const currentFocusScore = currentSummary?.focus_score?.score || 0;
  const currentProductivity = currentSummary?.productivity?.productive?.percentage || 0;

  const prevMetrics = prevSummary?.metrics;
  const prevFocusScore = prevSummary?.focus_score?.score || 0;
  const prevProductivity = prevSummary?.productivity?.productive?.percentage || 0;

  const currentActiveTime = currentMetrics ? currentMetrics.productive_time + currentMetrics.neutral_time + currentMetrics.non_productive_time : 0;
  const prevActiveTime = prevMetrics ? prevMetrics.productive_time + prevMetrics.neutral_time + prevMetrics.non_productive_time : 0;

  const focusScoreChange = calculateChange(currentFocusScore, prevFocusScore);
  const productivityChange = calculateChange(currentProductivity, prevProductivity);
  const activeTimeChange = calculateChange(currentActiveTime, prevActiveTime);
  const idleTimeChange = calculateChange(currentMetrics?.idle_time || 0, prevMetrics?.idle_time || 0);
  const productiveTimeChange = calculateChange(currentMetrics?.productive_time || 0, prevMetrics?.productive_time || 0);
  const nonProductiveTimeChange = calculateChange(currentMetrics?.non_productive_time || 0, prevMetrics?.non_productive_time || 0);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Performance Overview</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Performance Overview</h2>
      
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {/* Focus Score */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Percent size={18} className="text-purple-600 dark:text-purple-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Focus Score</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{Math.round(currentFocusScore)}%</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(focusScoreChange.direction)}
              <span className={`text-xs font-medium ${getChangeColor(focusScoreChange.direction)}`}>
                {formatChange(focusScoreChange)}
              </span>
            </div>
          )}
        </div>

        {/* Productivity */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={18} className="text-green-600 dark:text-green-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Productivity</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{Math.round(currentProductivity)}%</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(productivityChange.direction)}
              <span className={`text-xs font-medium ${getChangeColor(productivityChange.direction)}`}>
                {formatChange(productivityChange)}
              </span>
            </div>
          )}
        </div>

        {/* Active Time */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Clock size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Active Time</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{formatTime(currentActiveTime)}</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(activeTimeChange.direction)}
              <span className={`text-xs font-medium ${getChangeColor(activeTimeChange.direction)}`}>
                {formatChange(activeTimeChange, true)}
              </span>
            </div>
          )}
        </div>

        {/* Idle Time */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Pause size={18} className="text-gray-600 dark:text-gray-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Idle Time</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{formatTime(currentMetrics?.idle_time || 0)}</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(idleTimeChange.direction, false)}
              <span className={`text-xs font-medium ${getChangeColor(idleTimeChange.direction, false)}`}>
                {formatChange(idleTimeChange, true)}
              </span>
            </div>
          )}
        </div>

        {/* Productive Time */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <Activity size={18} className="text-green-600 dark:text-green-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Productive</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{formatTime(currentMetrics?.productive_time || 0)}</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(productiveTimeChange.direction)}
              <span className={`text-xs font-medium ${getChangeColor(productiveTimeChange.direction)}`}>
                {formatChange(productiveTimeChange, true)}
              </span>
            </div>
          )}
        </div>

        {/* Non-Productive Time */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <BarChart3 size={18} className="text-red-600 dark:text-red-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Non-Productive</span>
          </div>
          <p className="text-xl font-bold text-gray-900 dark:text-white">{formatTime(currentMetrics?.non_productive_time || 0)}</p>
          {prevSummary && (
            <div className="flex items-center gap-1 mt-1">
              {getChangeIcon(nonProductiveTimeChange.direction, false)}
              <span className={`text-xs font-medium ${getChangeColor(nonProductiveTimeChange.direction, false)}`}>
                {formatChange(nonProductiveTimeChange, true)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
