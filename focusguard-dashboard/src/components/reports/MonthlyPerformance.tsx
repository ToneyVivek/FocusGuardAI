/**
 * MonthlyPerformance Component
 * Shows weekly productivity breakdown for a month
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Award, AlertCircle } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { formatDateShort } from '../../utils/dateUtils';

interface WeeklyProductivity {
  weekNumber: number;
  startDate: string;
  endDate: string;
  productivity: number;
  focusScore: number;
  idleTime: number;
}

interface MonthlyPerformanceProps {
  startDate?: string;
  endDate?: string;
}

export const MonthlyPerformance: React.FC<MonthlyPerformanceProps> = ({ startDate, endDate }) => {
  // Fetch user-level daily trends using the aggregated endpoint
  const { data: trendsData, isLoading } = useQuery({
    queryKey: ['report', 'monthly', 'trends', startDate, endDate],
    queryFn: () => dashboardService.getUserTrends(startDate, endDate),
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

  const getWeekNumber = (dateString: string): number => {
    const date = new Date(dateString);
    const firstDayOfMonth = new Date(date.getFullYear(), date.getMonth(), 1);
    const dayOfMonth = date.getDate();
    const firstDayOfWeek = firstDayOfMonth.getDay();
    const offset = (firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1);
    const weekNumber = Math.ceil((dayOfMonth + offset) / 7);
    return weekNumber;
  };

  const processWeeklyData = (): { weeklyData: WeeklyProductivity[]; monthlyAverage: number; bestWeek: WeeklyProductivity | null; lowestWeek: WeeklyProductivity | null } => {
    const weeklyMap = new Map<number, {
      weekNumber: number;
      startDate: string;
      endDate: string;
      productivitySum: number;
      focusScoreSum: number;
      idleTimeSum: number;
      dayCount: number;
    }>();

    if (!trendsData?.daily_data || trendsData.daily_data.length === 0) {
      return { weeklyData: [], monthlyAverage: 0, bestWeek: null, lowestWeek: null };
    }

    trendsData.daily_data.forEach((dayData: any) => {
      if (dayData.total_active_time > 0) {
        const weekNumber = getWeekNumber(dayData.date);
        
        if (!weeklyMap.has(weekNumber)) {
          weeklyMap.set(weekNumber, {
            weekNumber,
            startDate: dayData.date,
            endDate: dayData.date,
            productivitySum: 0,
            focusScoreSum: 0,
            idleTimeSum: 0,
            dayCount: 0,
          });
        }

        const weekData = weeklyMap.get(weekNumber)!;
        weekData.productivitySum += dayData.productivity_score;
        weekData.focusScoreSum += dayData.focus_score || 0;
        weekData.idleTimeSum += dayData.idle_time || 0;
        weekData.dayCount += 1;
        
        // Update end date if this day is later
        if (dayData.date > weekData.endDate) {
          weekData.endDate = dayData.date;
        }
      }
    });

    // Calculate averages per week
    const weeklyData = Array.from(weeklyMap.values()).map(week => {
      return {
        weekNumber: week.weekNumber,
        startDate: week.startDate,
        endDate: week.endDate,
        productivity: week.dayCount > 0 ? week.productivitySum / week.dayCount : 0,
        focusScore: week.dayCount > 0 ? week.focusScoreSum / week.dayCount : 0,
        idleTime: week.idleTimeSum,
      };
    });

    // Sort by week number
    weeklyData.sort((a, b) => a.weekNumber - b.weekNumber);

    // Calculate monthly average (true tracked-day average: sum of all daily productivity scores / number of tracked days)
    let totalDailyProductivity = 0;
    let totalTrackedDays = 0;
    
    trendsData.daily_data.forEach((dayData: any) => {
      if (dayData.total_active_time > 0) {
        totalDailyProductivity += dayData.productivity_score;
        totalTrackedDays += 1;
      }
    });
    
    const monthlyAverage = totalTrackedDays > 0 ? totalDailyProductivity / totalTrackedDays : 0;

    // Find best and lowest weeks by productivity
    const sortedByProductivity = [...weeklyData].sort((a, b) => b.productivity - a.productivity);
    const bestWeek = sortedByProductivity[0] || null;
    const lowestWeek = sortedByProductivity[sortedByProductivity.length - 1] || null;

    return { weeklyData, monthlyAverage, bestWeek, lowestWeek };
  };

  const { weeklyData, monthlyAverage, bestWeek, lowestWeek } = processWeeklyData();

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Monthly Performance</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (weeklyData.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Monthly Performance</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">No activity data available for this month.</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Monthly Performance</h2>
      
      {/* Monthly Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {/* Average Productivity */}
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp size={18} className="text-blue-600 dark:text-blue-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">Average Productivity</span>
          </div>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{Math.round(monthlyAverage)}%</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Average across all tracked days this month</p>
        </div>

        {/* Best Week */}
        {bestWeek && (
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="flex items-center gap-2 mb-2">
              <Award size={18} className="text-green-600 dark:text-green-400" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Best Week</span>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">Week {bestWeek.weekNumber}</p>
            <p className="text-sm text-green-600 dark:text-green-400">{Math.round(bestWeek.productivity)}%</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Highest productivity week</p>
          </div>
        )}

        {/* Lowest Week */}
        {lowestWeek && (
          <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 mb-2">
              <AlertCircle size={18} className="text-red-600 dark:text-red-400" />
              <span className="text-xs text-gray-500 dark:text-gray-400">Lowest Week</span>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">Week {lowestWeek.weekNumber}</p>
            <p className="text-sm text-red-600 dark:text-red-400">{Math.round(lowestWeek.productivity)}%</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Lowest productivity week</p>
          </div>
        )}
      </div>

      {/* Weekly Breakdown */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Weekly Breakdown</h3>
        {weeklyData.map((week, index) => {
          const isBest = bestWeek?.weekNumber === week.weekNumber;
          const isLowest = lowestWeek?.weekNumber === week.weekNumber;
          const previousWeek = index > 0 ? weeklyData[index - 1] : null;
          
          const productivityChange = previousWeek 
            ? getComparisonChange(week.productivity, previousWeek.productivity)
            : null;
          
          const focusScoreChange = previousWeek
            ? getComparisonChange(week.focusScore, previousWeek.focusScore)
            : null;
          
          const idleTimeChange = previousWeek
            ? getComparisonChange(week.idleTime, previousWeek.idleTime, true)
            : null;
          
          return (
            <div
              key={week.weekNumber}
              className={`p-4 rounded-lg ${
                isBest ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' :
                isLowest ? 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800' :
                'bg-gray-50 dark:bg-gray-700'
              }`}
            >
              {/* Header: Week and Date Range with Comparison */}
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-semibold text-gray-900 dark:text-white">Week {week.weekNumber}</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">·</span>
                  <span className="text-xs text-gray-500 dark:text-gray-400">{formatDateShort(week.startDate)} – {formatDateShort(week.endDate)}</span>
                </div>
                {previousWeek && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 dark:text-gray-500">Compared with</span>
                    <span className="text-xs font-medium text-gray-600 dark:text-gray-400">Week {previousWeek.weekNumber}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">·</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{formatDateShort(previousWeek.startDate)} – {formatDateShort(previousWeek.endDate)}</span>
                  </div>
                )}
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
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{Math.round(week.productivity)}%</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousWeek ? `${Math.round(previousWeek.productivity)}%` : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        productivityChange 
                          ? getChangeColor(week.productivity, previousWeek?.productivity || 0)
                          : 'text-gray-400 dark:text-gray-500'
                      }`}>
                        {productivityChange ? productivityChange.display : 'No comparison available'}
                      </td>
                    </tr>
                    
                    {/* Focus Score */}
                    <tr className="border-b border-gray-100 dark:border-gray-700">
                      <td className="py-2 text-gray-700 dark:text-gray-300">Focus Score</td>
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{Math.round(week.focusScore)}%</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousWeek ? `${Math.round(previousWeek.focusScore)}%` : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        focusScoreChange 
                          ? getChangeColor(week.focusScore, previousWeek?.focusScore || 0)
                          : 'text-gray-400 dark:text-gray-500'
                      }`}>
                        {focusScoreChange ? focusScoreChange.display : 'No comparison available'}
                      </td>
                    </tr>
                    
                    {/* Idle Time */}
                    <tr>
                      <td className="py-2 text-gray-700 dark:text-gray-300">Idle Time</td>
                      <td className="py-2 text-right font-semibold text-gray-900 dark:text-white">{formatTime(week.idleTime)}</td>
                      <td className="py-2 text-right text-gray-600 dark:text-gray-400">
                        {previousWeek ? formatTime(previousWeek.idleTime) : 'No data'}
                      </td>
                      <td className={`py-2 text-right ${
                        idleTimeChange 
                          ? getChangeColor(week.idleTime, previousWeek?.idleTime || 0, true)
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
