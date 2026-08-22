/**
 * AreasToImprove Component
 * Identifies areas where the user can improve using deterministic rules
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Target, CheckCircle } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getPreviousPeriodDates } from '../../utils/dateUtils';
import { identifyImprovementAreas, type ImprovementArea as ImprovementAreaResult } from '../../services/insights';

interface AreasToImproveProps {
  startDate?: string;
  endDate?: string;
}

export const AreasToImprove: React.FC<AreasToImproveProps> = ({ startDate, endDate }) => {
  const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(startDate || '', endDate || '');

  // Fetch current period data
  const { data: currentSummary, isLoading: currentLoading } = useQuery({
    queryKey: ['report', 'improvement', 'current', startDate, endDate],
    queryFn: () => dashboardService.getUserSummary(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data
  const { data: prevSummary, isLoading: prevLoading } = useQuery({
    queryKey: ['report', 'improvement', 'previous', prevStart, prevEnd],
    queryFn: () => dashboardService.getUserSummary(prevStart, prevEnd),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch current hourly data
  const { data: currentHourly, isLoading: hourlyLoading } = useQuery({
    queryKey: ['report', 'improvement', 'hourly', startDate, endDate],
    queryFn: () => dashboardService.getHourlyAnalytics(startDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = currentLoading || prevLoading || hourlyLoading;

  const improvementAreas: ImprovementAreaResult[] = React.useMemo(() => {
    return identifyImprovementAreas(
      currentSummary,
      prevSummary,
      currentHourly?.hours || []
    );
  }, [currentSummary, prevSummary, currentHourly]);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Areas to Improve</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (!currentSummary) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Areas to Improve</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Insufficient data for improvement analysis.</p>
      </div>
    );
  }

  if (improvementAreas.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Areas to Improve</h2>
        <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-3">
            <CheckCircle size={20} className="text-green-600 dark:text-green-400" />
            <p className="text-gray-900 dark:text-white">No significant productivity concerns were identified during this period.</p>
          </div>
        </div>
      </div>
    );
  }

  const getSeverityColor = (severity: 'high' | 'medium' | 'low'): string => {
    switch (severity) {
      case 'high': return 'border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20';
      case 'medium': return 'border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-900/20';
      case 'low': return 'border-yellow-300 dark:border-yellow-700 bg-yellow-50 dark:bg-yellow-900/20';
    }
  };

  const getSeverityIcon = (severity: 'high' | 'medium' | 'low') => {
    switch (severity) {
      case 'high': return <AlertTriangle size={18} className="text-red-600 dark:text-red-400" />;
      case 'medium': return <AlertTriangle size={18} className="text-orange-600 dark:text-orange-400" />;
      case 'low': return <Target size={18} className="text-yellow-600 dark:text-yellow-400" />;
    }
  };

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Areas to Improve</h2>
      
      <div className="space-y-3">
        {improvementAreas.map((area, index) => (
          <div
            key={index}
            className={`p-4 rounded-lg border ${getSeverityColor(area.severity)}`}
          >
            <div className="flex items-start gap-3">
              {getSeverityIcon(area.severity)}
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{area.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{area.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

