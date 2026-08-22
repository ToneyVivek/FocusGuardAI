/**
 * WeeklyPerformance Component
 * Shows daily productivity, focus score, idle time with weekday-to-weekday comparison
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Award, AlertCircle } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getCurrentWeekRange, formatDateShort } from '../../utils/dateUtils';

interface DailyProductivity {
  date: string;
  productivity: number;
  focusScore: number;
  idleTime: number;
}

export const WeeklyPerformance: React.FC = () => {
  const { start_date, end_date } = getCurrentWeekRange();

  // Fetch user-level daily trends with previous week data
  const { data: trendsData, isLoading } = useQuery({
    queryKey: ['report', 'weekly', 'trends', start_date, end_date],
    queryFn: () => dashboardService.getUserTrends(start_date, end_date, true),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const getDayName = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  };

  const getDayOfWeek = (dateString: string): number => {
    const date = new Date(dateString);
    return date.getDay(); // 0 = Sunday, 1 = Monday, etc.
  };

  const processDailyData = (): { dailyData: DailyProductivity[]; weeklyAverage: number; bestDay: DailyProductivity | null; lowestDay: DailyProductivity | null } => {
    const dailyData: DailyProductivity[] = [];
    let totalProductivity = 0;
    let validDays = 0;

    if (!trendsData?.daily_data || trendsData.daily_data.length === 0) {
      return { dailyData, weeklyAverage: 0, bestDay: null, lowestDay: null };
    }

    trendsData.daily_data.forEach((dayData: any) => {
      if (dayData.total_active_time > 0) {
        dailyData.push({
          date: dayData.date,
          productivity: dayData.productivity_score,
          focusScore: dayData.focus_score,
          idleTime: dayData.idle_time || 0,
        });
        totalProductivity += dayData.productivity_score;
        validDays++;
      }
    });

    const weeklyAverage = validDays > 0 ? totalProductivity / validDays : 0;

    // Find best and lowest days by productivity
    const sortedByProductivity = [...dailyData].sort((a, b) => b.productivity - a.productivity);
    const bestDay = sortedByProductivity[0] || null;
    const lowestDay = sortedByProductivity[sortedByProductivity.length - 1] || null;

    return { dailyData, weeklyAverage, bestDay, lowestDay };
  };

  const { dailyData, weeklyAverage, bestDay, lowestDay } = processDailyData();
  const previousWeekData = trendsData?.previous_week_data || {};

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Weekly Performance</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (dailyData.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Weekly Performance</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">No activity data available for this week.</p>
      </div>
    );
  }

  const getComparisonChange = (current: number, previous: number, isTime: boolean = false) => {
    const diff = current - previous;
    if (Math.abs(diff) < 0.01 && !isTime) return { value: 0, display: '→ 0', hasChange: false };
    if (Math.abs(diff) < 1 && isTime) return { value: 0, display: '→ 0', hasChange: false };
    
    const displayValue = isTime ? formatTime(Math.abs(diff)) : `${Math.abs(diff).toFixed(0)} pp`;
    const arrow = diff > 0 ? '↑' : '↓';
    
    return { value: diff, display: `${arrow} ${displayValue}`, hasChange: true };
  };

  const getChangeColor = (current: number, previous: number, isTime: boolean = false): string => {
    const diff = current - previous;
    if (Math.abs(diff) < 0.01 && !isTime) return 'text-gray-600 dark:text-gray-400';
    if (Math.abs(diff) < 1 && isTime) return 'text-gray-600 dark:text-gray-400';
    
    // For time metrics (idle time), decrease is good (green), increase is bad (red)
    if (isTime) {
      return diff < 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
    }
    // For percentage metrics (productivity, focus score), increase is good (green), decrease is bad (red)
    return diff > 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
  };

  const getPreviousWeekDate = (currentDate: string): string => {
    const date = new Date(currentDate);
    const prevDate = new Date(date);
    prevDate.setDate(prevDate.getDate() - 7);
    return formatDateShort(prevDate.toISOString().split('T')[0]);
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Weekly Performance</h2>
      
      {/* Weekly Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Weekly Average */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Weekly Average</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{Math.round(weeklyAverage)}%</p>
        </div>

        {/* Best Day */}
        {bestDay && (
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 mb-2">
              <Award size={18} className="text-green-600 dark:text-green-400" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Best Day</span>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{getDayName(bestDay.date)}</p>
            <p className="text-sm text-green-600 dark:text-green-400">{Math.round(bestDay.productivity)}%</p>
          </div>
        )}

        {/* Lowest Day */}
        {lowestDay && (
          <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle size={18} className="text-red-600 dark:text-red-400" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Lowest Day</span>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{getDayName(lowestDay.date)}</p>
            <p className="text-sm text-red-600 dark:text-red-400">{Math.round(lowestDay.productivity)}%</p>
          </div>
        )}
      </div>

      {/* Daily Breakdown */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Daily Breakdown</h3>
        {dailyData.map((day) => {
          const isBest = bestDay?.date === day.date;
          const isLowest = lowestDay?.date === day.date;
          const dayOfWeek = getDayOfWeek(day.date);
          const previousData = previousWeekData[dayOfWeek];
          const previousWeekDate = getPreviousWeekDate(day.date);
          
          const productivityChange = previousData 
            ? getComparisonChange(day.productivity, previousData.productivity_score)
            : null;
          
          const focusScoreChange = previousData
            ? getComparisonChange(day.focusScore, previousData.focus_score)
            : null;
          
          const idleTimeChange = previousData
            ? getComparisonChange(day.idleTime, previousData.idle_time, true)
            : null;
          
          return (
            <div
              key={day.date}
              className={`p-4 rounded-lg ${
                isBest ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' :
                isLowest ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' :
                'bg-gray-50 dark:bg-gray-700'
              }`}
            >
              {/* Header: Day and Date with Comparison Date */}
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">{getDayName(day.date)}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">·</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{formatDateShort(day.date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400 dark:text-gray-500">Compared with</span>
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{getDayName(day.date)}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">·</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{previousWeekDate}</span>
                </div>
              </div>
              
              {/* Metrics Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left py-2 font-medium">Metric</th>
                      <th className="text-right py-2 font-medium">Current</th>
                      <th className="text-right py-2 font-medium">Previous Week</th>
                      <th className="text-right py-2 font-medium">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {/* Productivity */}
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-2 text-gray-700 dark:text-gray-300">Productivity</td>
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{Math.round(day.productivity)}%</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousData ? `${Math.round(previousData.productivity_score)}%` : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        productivityChange 
                          ? getChangeColor(day.productivity, previousData?.productivity_score || 0)
                          : 'text-gray-400 dark:text-gray-500'
                      }`}>
                        {productivityChange ? productivityChange.display : 'No comparison available'}
                      </td>
                    </tr>
                    
                    {/* Focus Score */}
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-2 text-gray-700 dark:text-gray-300">Focus Score</td>
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{Math.round(day.focusScore)}%</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousData ? `${Math.round(previousData.focus_score)}%` : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        focusScoreChange 
                          ? getChangeColor(day.focusScore, previousData?.focus_score || 0)
                          : 'text-gray-400 dark:text-gray-500'
                      }`}>
                        {focusScoreChange ? focusScoreChange.display : 'No comparison available'}
                      </td>
                    </tr>
                    
                    {/* Idle Time */}
                    <tr>
                      <td className="py-2 text-gray-700 dark:text-gray-300">Idle Time</td>
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{formatTime(day.idleTime)}</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousData ? formatTime(previousData.idle_time) : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        idleTimeChange 
                          ? getChangeColor(day.idleTime, previousData?.idle_time || 0, true)
                          : 'text-gray-400 dark:text-gray-500'
                      }`}>
                        {idleTimeChange ? idleTimeChange.display : 'No comparison available'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

