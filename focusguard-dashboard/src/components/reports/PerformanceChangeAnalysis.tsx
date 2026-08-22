/**
 * PerformanceChangeAnalysis Component
 * Explains why performance changed using deterministic rule-based analysis
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { TrendingUp, TrendingDown, CheckCircle, AlertTriangle, Target } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getPreviousPeriodDates } from '../../utils/dateUtils';
import {
  analyzePerformanceChange,
  formatHourRange,
  type PerformanceChangeAnalysis as PerformanceChangeAnalysisResult,
} from '../../services/insights';

interface PerformanceChangeAnalysisProps {
  startDate?: string;
  endDate?: string;
}

export const PerformanceChangeAnalysis: React.FC<PerformanceChangeAnalysisProps> = ({ startDate, endDate }) => {
  const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(startDate || '', endDate || '');

  // Fetch current period data
  const { data: currentSummary, isLoading: currentLoading } = useQuery({
    queryKey: ['report', 'change-analysis', 'current', startDate, endDate],
    queryFn: () => dashboardService.getUserSummary(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data
  const { data: prevSummary, isLoading: prevLoading } = useQuery({
    queryKey: ['report', 'change-analysis', 'previous', prevStart, prevEnd],
    queryFn: () => dashboardService.getUserSummary(prevStart, prevEnd),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch current hourly data
  const { data: currentHourly, isLoading: hourlyLoading } = useQuery({
    queryKey: ['report', 'change-analysis', 'hourly', startDate, endDate],
    queryFn: () => dashboardService.getHourlyAnalytics(startDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = currentLoading || prevLoading || hourlyLoading;

  const analysis: PerformanceChangeAnalysisResult = React.useMemo(() => {
    return analyzePerformanceChange(
      currentSummary,
      prevSummary,
      currentHourly?.hours || []
    );
  }, [currentSummary, prevSummary, currentHourly]);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Why Did My Performance Change?</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (!currentSummary || !prevSummary) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Why Did My Performance Change?</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Insufficient data for performance change analysis.</p>
      </div>
    );
  }

  const isImprovement = analysis.overallDirection === 'positive';

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Why Did My Performance Change?</h2>
      
      {/* Summary */}
      <div className={`p-4 rounded-lg mb-6 ${isImprovement ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'}`}>
        <div className="flex items-start gap-3">
          {isImprovement ? (
            <TrendingUp size={24} className="text-green-600 dark:text-green-400 mt-0.5" />
          ) : (
            <TrendingDown size={24} className="text-red-600 dark:text-red-400 mt-0.5" />
          )}
          <p className="text-gray-900 dark:text-white">{analysis.summary}</p>
        </div>
      </div>

      {/* Contributing Factors */}
      {analysis.factors.length > 0 ? (
        <div>
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Main Contributors</h3>
          <div className="space-y-3">
            {analysis.factors.map((factor, index) => (
              <div
                key={index}
                className={`flex items-start gap-3 p-3 rounded-lg ${
                  factor.direction === 'positive' ? 'bg-green-50 dark:bg-green-900/20' : 'bg-orange-50 dark:bg-orange-900/20'
                }`}
              >
                {factor.direction === 'positive' ? (
                  <CheckCircle size={18} className="text-green-600 dark:text-green-400 mt-0.5 flex-shrink-0" />
                ) : (
                  <AlertTriangle size={18} className="text-orange-600 dark:text-orange-400 mt-0.5 flex-shrink-0" />
                )}
                <div className="flex-1">
                  <p className="text-sm text-gray-900 dark:text-white">{factor.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
            <Target size={18} />
            <p className="text-sm">No significant factors contributing to the performance change were identified.</p>
          </div>
        </div>
      )}

      {/* Peak and Lowest Ranges */}
      {(analysis.peakRange || analysis.lowestRange) && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          {analysis.peakRange && (
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
              <h3 className="text-sm font-semibold text-green-900 dark:text-green-300 mb-2">Strongest Focus Period</h3>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHourRange(analysis.peakRange.start, analysis.peakRange.end)}</p>
              <p className="text-sm text-green-600 dark:text-green-400">Average productivity: {Math.round(analysis.peakRange.avg)}%</p>
            </div>
          )}
          {analysis.lowestRange && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
              <h3 className="text-sm font-semibold text-red-900 dark:text-red-300 mb-2">Weakest Focus Period</h3>
              <p className="text-lg font-bold text-gray-900 dark:text-white">{formatHourRange(analysis.lowestRange.start, analysis.lowestRange.end)}</p>
              <p className="text-sm text-red-600 dark:text-red-400">Average productivity: {Math.round(analysis.lowestRange.avg)}%</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

