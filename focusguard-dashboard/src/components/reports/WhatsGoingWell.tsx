/**
 * WhatsGoingWell Component
 * Identifies positive patterns and strengths using deterministic rules
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle, TrendingUp, Award, Clock, Activity } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getPreviousPeriodDates } from '../../utils/dateUtils';
import { identifyStrengths, type Strength as StrengthResult } from '../../services/insights';

interface WhatsGoingWellProps {
  startDate?: string;
  endDate?: string;
}

export const WhatsGoingWell: React.FC<WhatsGoingWellProps> = ({ startDate, endDate }) => {
  const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(startDate || '', endDate || '');

  // Fetch current period data
  const { data: currentSummary, isLoading: currentLoading } = useQuery({
    queryKey: ['report', 'strengths', 'current', startDate, endDate],
    queryFn: () => dashboardService.getUserSummary(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data
  const { data: prevSummary, isLoading: prevLoading } = useQuery({
    queryKey: ['report', 'strengths', 'previous', prevStart, prevEnd],
    queryFn: () => dashboardService.getUserSummary(prevStart, prevEnd),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch current hourly data
  const { data: currentHourly, isLoading: hourlyLoading } = useQuery({
    queryKey: ['report', 'strengths', 'hourly', startDate, endDate],
    queryFn: () => dashboardService.getHourlyAnalytics(startDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = currentLoading || prevLoading || hourlyLoading;

  const strengths: StrengthResult[] = React.useMemo(() => {
    return identifyStrengths(
      currentSummary,
      prevSummary,
      currentHourly?.hours || []
    );
  }, [currentSummary, prevSummary, currentHourly]);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">What I'm Doing Well</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (!currentSummary) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">What I'm Doing Well</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Insufficient data for strengths analysis.</p>
      </div>
    );
  }

  if (strengths.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">What I'm Doing Well</h2>
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-3">
            <Activity size={20} className="text-gray-400 dark:text-gray-500" />
            <p className="text-gray-600 dark:text-gray-400">Performance remained relatively stable during this period.</p>
          </div>
        </div>
      </div>
    );
  }

  const getIcon = (type: StrengthResult['type']) => {
    switch (type) {
      case 'productivity_improvement':
      case 'high_productivity':
        return <TrendingUp size={18} className="text-green-600 dark:text-green-400" />;
      case 'focus_improvement':
        return <Award size={18} className="text-purple-600 dark:text-purple-400" />;
      case 'idle_decrease':
        return <Clock size={18} className="text-blue-600 dark:text-blue-400" />;
      case 'productive_increase':
        return <Activity size={18} className="text-green-600 dark:text-green-400" />;
      case 'strong_hours':
        return <Award size={18} className="text-yellow-600 dark:text-yellow-400" />;
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">What I'm Doing Well</h2>
      
      <div className="space-y-3">
        {strengths.map((strength, index) => (
          <div
            key={index}
            className="p-4 rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20"
          >
            <div className="flex items-start gap-3">
              {getIcon(strength.type)}
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{strength.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{strength.description}</p>
              </div>
              <CheckCircle size={18} className="text-green-600 dark:text-green-400 flex-shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

