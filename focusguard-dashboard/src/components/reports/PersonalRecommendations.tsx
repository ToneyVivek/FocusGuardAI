/**
 * PersonalRecommendations Component
 * Provides rule-based personalized recommendations
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lightbulb, Clock, Target, TrendingUp, AlertCircle } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { getPreviousPeriodDates } from '../../utils/dateUtils';
import { generateRecommendations, type Recommendation as RecommendationResult } from '../../services/insights';

interface PersonalRecommendationsProps {
  startDate?: string;
  endDate?: string;
}

const iconMap: Record<string, React.ReactNode> = {
  target: <Target size={18} className="text-blue-600 dark:text-blue-400" />,
  alert: <AlertCircle size={18} className="text-orange-600 dark:text-orange-400" />,
  clock: <Clock size={18} className="text-purple-600 dark:text-purple-400" />,
  trending_up: <TrendingUp size={18} className="text-green-600 dark:text-green-400" />,
  lightbulb: <Lightbulb size={18} className="text-gray-600 dark:text-gray-400" />,
};

export const PersonalRecommendations: React.FC<PersonalRecommendationsProps> = ({ startDate, endDate }) => {
  const { start: prevStart, end: prevEnd } = getPreviousPeriodDates(startDate || '', endDate || '');

  // Fetch current period data
  const { data: currentSummary, isLoading: currentLoading } = useQuery({
    queryKey: ['report', 'recommendations', 'current', startDate, endDate],
    queryFn: () => dashboardService.getUserSummary(startDate, endDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch previous period data
  const { data: prevSummary, isLoading: prevLoading } = useQuery({
    queryKey: ['report', 'recommendations', 'previous', prevStart, prevEnd],
    queryFn: () => dashboardService.getUserSummary(prevStart, prevEnd),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // Fetch current hourly data
  const { data: currentHourly, isLoading: hourlyLoading } = useQuery({
    queryKey: ['report', 'recommendations', 'hourly', startDate, endDate],
    queryFn: () => dashboardService.getHourlyAnalytics(startDate),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const isLoading = currentLoading || prevLoading || hourlyLoading;

  const recommendations: RecommendationResult[] = React.useMemo(() => {
    return generateRecommendations(
      currentSummary,
      prevSummary,
      currentHourly?.hours || []
    );
  }, [currentSummary, prevSummary, currentHourly]);

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Personal Recommendations</h2>
        <div className="h-32 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (!currentSummary) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Personal Recommendations</h2>
        <p className="text-sm text-gray-500 dark:text-gray-400">Insufficient data for recommendations.</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-6">Personal Recommendations</h2>
      
      <div className="space-y-4">
        {recommendations.map((recommendation, index) => (
          <div
            key={index}
            className="p-4 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-900/20"
          >
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-0.5">
                {iconMap[recommendation.icon] || <Lightbulb size={18} className="text-gray-600 dark:text-gray-400" />}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-gray-900 dark:text-white mb-1">{recommendation.title}</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{recommendation.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg border border-gray-200 dark:border-gray-700">
        <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
          These recommendations are based on rule-based analysis of your productivity patterns. 
          For personalized AI-powered insights, visit the AI Coach page.
        </p>
      </div>
    </div>
  );
};

