/**
 * TodayProductivity Component
 * Displays today's productivity summary cards for the Employee Dashboard
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Target, Clock, Pause, Percent } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import { StatCard } from './StatCard';

export const TodayProductivity: React.FC = () => {
  // Fetch today's summary
  const { data: todaySummary, isLoading } = useQuery({
    queryKey: ['dashboard', 'today'],
    queryFn: () => dashboardService.getTodaySummary(),
    staleTime: 1 * 60 * 1000, // 1 minute - refresh more frequently for today's data
    refetchOnWindowFocus: true,
  });

  const metrics = todaySummary?.metrics;
  const focusScore = todaySummary?.focus_score;

  // Format time in hours and minutes
  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (hours > 0) {
      if (minutes > 0) {
        return `${hours}h ${minutes}m`;
      }
      return `${hours}h`;
    }
    return `${minutes}m`;
  };

  // Calculate productivity percentage from metrics
  const productiveTime = metrics?.productive_time || 0;
  const totalActiveTime = metrics?.total_focus_time || 0;
  const productivityPercentage = totalActiveTime > 0 
    ? Math.round((productiveTime / totalActiveTime) * 100) 
    : 0;

  return (
    <div className="mb-8">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Today's Productivity</h2>
        <p className="text-sm text-gray-600 dark:text-gray-400">Your productivity and focus activity for today</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Focus Score */}
        <StatCard
          title="Focus Score"
          value={focusScore ? `${Math.round(focusScore.score)}%` : '--'}
          icon={Target}
          isLoading={isLoading}
        />

        {/* Productivity */}
        <StatCard
          title="Productivity"
          value={totalActiveTime > 0 ? `${productivityPercentage}%` : '--'}
          icon={Percent}
          isLoading={isLoading}
        />

        {/* Active Time */}
        <StatCard
          title="Active Time"
          value={metrics ? formatTime(totalActiveTime) : '--'}
          icon={Clock}
          isLoading={isLoading}
        />

        {/* Idle Time */}
        <StatCard
          title="Idle Time"
          value={metrics ? formatTime(metrics.idle_time) : '--'}
          icon={Pause}
          isLoading={isLoading}
        />
      </div>
    </div>
  );
};
