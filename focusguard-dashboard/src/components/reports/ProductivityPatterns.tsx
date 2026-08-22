/**
 * ProductivityPatterns Component
 * Identifies peak/lowest productivity hours and category patterns
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, AlertCircle, Folder, Globe } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import {
  analyzeHourlyPatterns,
  formatHour,
  formatHourRange,
  type HourlyPattern,
} from '../../services/insights';

interface ProductivityPatternsProps {
  startDate?: string;
  endDate?: string;
}

export const ProductivityPatterns: React.FC<ProductivityPatternsProps> = ({ startDate, endDate }) => {
  // Fetch hourly analytics
  const { data: hourlyData, isLoading: hourlyLoading } = useQuery({
    queryKey: ['report', 'patterns', 'hourly', startDate, endDate],
    queryFn: () => dashboardService.getHourlyAnalytics(startDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch category breakdown
  const { data: categoryData, isLoading: categoryLoading } = useQuery({
    queryKey: ['report', 'patterns', 'categories', startDate, endDate],
    queryFn: () => dashboardService.getUserCategories(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = hourlyLoading || categoryLoading;

  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const hourlyPatterns: HourlyPattern = React.useMemo(() => {
    return analyzeHourlyPatterns(hourlyData?.hours || []);
  }, [hourlyData]);

  // Analyze category patterns
  const analyzeCategoryPatterns = () => {
    if (!categoryData?.categories || categoryData.categories.length === 0) {
      return { strongestProductive: null, mostTimeSpent: null };
    }

    const categories = categoryData.categories;
    
    // Sort categories by duration (highest first)
    const sortedByDuration = [...categories].sort((a, b) => b.duration_seconds - a.duration_seconds);
    
    // Strongest Category: the category with the highest duration
    // Note: The API doesn't directly provide productivity classification per category
    // We use duration as a proxy for strength/impact
    const strongestProductive = sortedByDuration[0] || null;
    
    // Most Time Spent: also the category with the highest duration
    // This is the same as strongestProductive since both use duration
    // We keep them as separate concepts for future enhancement if productivity classification is added
    const mostTimeSpent = sortedByDuration[0] || null;

    return { strongestProductive, mostTimeSpent };
  };

  const { strongestProductive, mostTimeSpent } = analyzeCategoryPatterns();

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">My Productivity Patterns</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (!hourlyData?.hours || hourlyData.hours.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">My Productivity Patterns</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Not enough data to determine productivity patterns.</p>
      </div>
    );
  }

  const { peakHours, lowestHours, peakRange, lowestRange } = hourlyPatterns;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">My Productivity Patterns</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Peak Productivity */}
        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 mb-3">
            <Award size={18} className="text-green-600 dark:text-green-400" />
            <h3 className="font-semibold text-green-900 dark:text-green-300">Peak Productivity</h3>
          </div>
          
          {peakRange ? (
            <div className="mb-3">
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHourRange(peakRange.start, peakRange.end)}</p>
              <p className="text-sm text-green-600 dark:text-green-400">Average productivity: {Math.round(peakRange.avg)}%</p>
            </div>
          ) : peakHours.length > 0 ? (
            <div className="mb-3">
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHour(peakHours[0])}</p>
              <p className="text-sm text-green-600 dark:text-green-400">Productivity: {Math.round(hourlyData.hours.find((h: any) => h.hour === peakHours[0])?.productivity_score || 0)}%</p>
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">No peak hours identified</p>
          )}

          {peakHours.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Top productive hours:</p>
              {peakHours.slice(0, 3).map((hour) => {
                const hourData = hourlyData.hours.find((h: any) => h.hour === hour);
                if (!hourData) return null;
                return (
                  <div key={hour} className="flex justify-between text-xs">
                    <span className="text-gray-600 dark:text-gray-400">{formatHour(hour)}</span>
                    <span className="text-green-600 dark:text-green-400 font-medium">{Math.round(hourData.productivity_score)}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lowest Productivity */}
        <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
          <div className="flex items-center gap-2 mb-3">
            <AlertCircle size={18} className="text-red-600 dark:text-red-400" />
            <h3 className="font-semibold text-red-900 dark:text-red-300">Lowest Productivity</h3>
          </div>
          
          {lowestRange ? (
            <div className="mb-3">
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHourRange(lowestRange.start, lowestRange.end)}</p>
              <p className="text-sm text-red-600 dark:text-red-400">Average productivity: {Math.round(lowestRange.avg)}%</p>
            </div>
          ) : lowestHours.length > 0 ? (
            <div className="mb-3">
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHour(lowestHours[0])}</p>
              <p className="text-sm text-red-600 dark:text-red-400">Productivity: {Math.round(hourlyData.hours.find((h: any) => h.hour === lowestHours[0])?.productivity_score || 0)}%</p>
            </div>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">No low hours identified</p>
          )}

          {lowestHours.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Lowest productive hours:</p>
              {lowestHours.slice(0, 3).map((hour) => {
                const hourData = hourlyData.hours.find((h: any) => h.hour === hour);
                if (!hourData) return null;
                return (
                  <div key={hour} className="flex justify-between text-xs">
                    <span className="text-gray-600 dark:text-gray-400">{formatHour(hour)}</span>
                    <span className="text-red-600 dark:text-red-400 font-medium">{Math.round(hourData.productivity_score)}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category Patterns */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Strongest Productive Category */}
        {strongestProductive && (
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-center gap-2 mb-2">
              <Folder size={18} className="text-blue-600 dark:text-blue-400" />
              <h3 className="font-semibold text-blue-900 dark:text-blue-300">Strongest Category</h3>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{strongestProductive.category}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{formatTime(strongestProductive.duration_seconds)}</p>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">{Math.round(strongestProductive.percentage)}% of total time</p>
          </div>
        )}

        {/* Most Time Spent */}
        {mostTimeSpent && mostTimeSpent.category !== strongestProductive?.category && (
          <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2 mb-2">
              <Globe size={18} className="text-orange-600 dark:text-orange-400" />
              <h3 className="font-semibold text-orange-900 dark:text-orange-300">Most Time Spent</h3>
            </div>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{mostTimeSpent.category}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{formatTime(mostTimeSpent.duration_seconds)}</p>
            <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">{Math.round(mostTimeSpent.percentage)}% of total time</p>
          </div>
        )}
      </div>
    </div>
  );
};

