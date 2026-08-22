/**
 * TodayVsYesterday Component
 * Compares today's performance with yesterday's
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, Clock, Pause, Percent, Activity, BarChart3 } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getTodayLocal, getYesterdayLocal } from '../../utils/dateUtils';

export const TodayVsYesterday: React.FC = () => {
  const today = getTodayLocal();
  const yesterday = getYesterdayLocal();

  // Fetch today's data
  const { data: todaySummary, isLoading: todayLoading } = useQuery({
    queryKey: ['report', 'today-vs-yesterday', 'today'],
    queryFn: () => dashboardService.getUserSummary(today, today),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch yesterday's data
  const { data: yesterdaySummary, isLoading: yesterdayLoading } = useQuery({
    queryKey: ['report', 'today-vs-yesterday', 'yesterday'],
    queryFn: () => dashboardService.getUserSummary(yesterday, yesterday),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = todayLoading || yesterdayLoading;

  const calculateChange = (current: number, previous: number): { value: number; percentage: number } => {
    if (previous === 0) {
      return { value: current, percentage: current > 0 ? 100 : 0 };
    }
    const value = current - previous;
    const percentage = ((current - previous) / previous) * 100;
    return { value, percentage };
  };

  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const todayMetrics = todaySummary?.metrics;
  const todayFocusScore = todaySummary?.focus_score?.score || 0;
  const todayProductivity = todaySummary?.productivity?.productive?.percentage || 0;

  const yesterdayMetrics = yesterdaySummary?.metrics;
  const yesterdayFocusScore = yesterdaySummary?.focus_score?.score || 0;
  const yesterdayProductivity = yesterdaySummary?.productivity?.productive?.percentage || 0;

  const todayActiveTime = todayMetrics ? todayMetrics.productive_time + todayMetrics.neutral_time + todayMetrics.non_productive_time : 0;
  const yesterdayActiveTime = yesterdayMetrics ? yesterdayMetrics.productive_time + yesterdayMetrics.neutral_time + yesterdayMetrics.non_productive_time : 0;

  const productivityChange = calculateChange(todayProductivity, yesterdayProductivity);
  const focusScoreChange = calculateChange(todayFocusScore, yesterdayFocusScore);
  const activeTimeChange = calculateChange(todayActiveTime, yesterdayActiveTime);
  const idleTimeChange = calculateChange(todayMetrics?.idle_time || 0, yesterdayMetrics?.idle_time || 0);
  const productiveTimeChange = calculateChange(todayMetrics?.productive_time || 0, yesterdayMetrics?.productive_time || 0);
  const nonProductiveTimeChange = calculateChange(todayMetrics?.non_productive_time || 0, yesterdayMetrics?.non_productive_time || 0);

  const renderChange = (change: { value: number; percentage: number }, isTime: boolean = false, isPositiveGood: boolean = true) => {
    if (change.percentage === 0) return <span className="text-gray-400">—</span>;
    
    const isPositive = change.percentage > 0;
    const isGood = isPositiveGood ? isPositive : !isPositive;
    const colorClass = isGood ? 'text-green-600' : 'text-red-600';
    const icon = isPositive ? <TrendingUp size={14} className={colorClass} /> : <TrendingDown size={14} className={colorClass} />;
    
    return (
      <div className="flex items-center gap-1">
        {icon}
        <span className={`text-sm font-medium ${colorClass}`}>
          {isTime ? formatTime(Math.abs(change.value)) : `${Math.abs(change.percentage).toFixed(0)}%`}
        </span>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Today vs Yesterday</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  // Handle case where there's no data for today or yesterday
  if (!todaySummary && !yesterdaySummary) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Today vs Yesterday</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">No activity data available for comparison.</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Today vs Yesterday</h2>
      
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700">
              <th className="text-left text-sm font-medium text-gray-500 dark:text-gray-400 pb-3">Metric</th>
              <th className="text-right text-sm font-medium text-gray-500 dark:text-gray-400 pb-3">Today</th>
              <th className="text-right text-sm font-medium text-gray-500 dark:text-gray-400 pb-3">Yesterday</th>
              <th className="text-right text-sm font-medium text-gray-500 dark:text-gray-400 pb-3">Change</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {/* Productivity */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <TrendingUp size={16} className="text-green-600 dark:text-green-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Productivity</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? `${Math.round(todayProductivity)}%` : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? `${Math.round(yesterdayProductivity)}%` : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(productivityChange, false, true) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>

            {/* Focus Score */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <Percent size={16} className="text-purple-600 dark:text-purple-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Focus Score</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? `${Math.round(todayFocusScore)}%` : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? `${Math.round(yesterdayFocusScore)}%` : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(focusScoreChange, false, true) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>

            {/* Active Time */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <Clock size={16} className="text-blue-600 dark:text-blue-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Active Time</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? formatTime(todayActiveTime) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? formatTime(yesterdayActiveTime) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(activeTimeChange, true, true) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>

            {/* Idle Time */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <Pause size={16} className="text-gray-600 dark:text-gray-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Idle Time</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? formatTime(todayMetrics?.idle_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? formatTime(yesterdayMetrics?.idle_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(idleTimeChange, true, false) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>

            {/* Productive Time */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <Activity size={16} className="text-green-600 dark:text-green-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Productive Time</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? formatTime(todayMetrics?.productive_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? formatTime(yesterdayMetrics?.productive_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(productiveTimeChange, true, true) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>

            {/* Non-Productive Time */}
            <tr>
              <td className="py-3">
                <div className="flex items-center gap-2">
                  <BarChart3 size={16} className="text-red-600 dark:text-red-400" />
                  <span className="text-sm text-gray-700 dark:text-gray-300">Non-Productive Time</span>
                </div>
              </td>
              <td className="text-right py-3">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {todaySummary ? formatTime(todayMetrics?.non_productive_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  {yesterdaySummary ? formatTime(yesterdayMetrics?.non_productive_time || 0) : '—'}
                </span>
              </td>
              <td className="text-right py-3">
                {todaySummary && yesterdaySummary ? renderChange(nonProductiveTimeChange, true, false) : <span className="text-gray-400 dark:text-gray-500">—</span>}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
