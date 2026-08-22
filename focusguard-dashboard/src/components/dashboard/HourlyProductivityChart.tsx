/**
 * HourlyProductivityChart Component
 * Displays the complete 24-hour day (12 AM - 11 PM) with all hourly data points. Use spaced X-axis labels to prevent clutter.
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { dashboardService } from '../../services/dashboard';

interface HourlyData {
  hour: number;
  active_time_seconds: number;
  productive_time_seconds: number;
  idle_time_seconds: number;
  productivity_score: number;
}

export const HourlyProductivityChart: React.FC = () => {
  // Fetch today's hourly analytics
  const { data: hourlyData, isLoading } = useQuery({
    queryKey: ['dashboard', 'hourly', 'today'],
    queryFn: () => dashboardService.getHourlyAnalytics(),
    staleTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: false,
  });

  // Format hour for display (e.g., "9 AM", "10 AM")
  const formatHour = (hour: number): string => {
    if (hour === 0) return '12 AM';
    if (hour === 12) return '12 PM';
    if (hour < 12) return `${hour} AM`;
    return `${hour - 12} PM`;
  };

  // Format time for tooltip
  const formatTime = (seconds: number): string => {
    if (seconds === 0) return '0m';
    const minutes = Math.round(seconds / 60);
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;
      return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
    }
    return `${minutes}m`;
  };

  // Prepare chart data - displays complete 24-hour day
  const chartData = React.useMemo(() => {
    if (!hourlyData?.hours || hourlyData.hours.length === 0) {
      return [];
    }

    // Create a map of all hours (0-23) with default values
    const allHoursMap = new Map<number, HourlyData>();
    for (let i = 0; i < 24; i++) {
      allHoursMap.set(i, {
        hour: i,
        active_time_seconds: 0,
        productive_time_seconds: 0,
        idle_time_seconds: 0,
        productivity_score: 0,
      });
    }

    // Fill in actual data
    hourlyData.hours.forEach((item: HourlyData) => {
      allHoursMap.set(item.hour, item);
    });

    // Convert to array with all 24 hours (no filtering)
    return Array.from(allHoursMap.values()).map((item: HourlyData) => ({
      hour: formatHour(item.hour),
      hourNumber: item.hour, // Store original hour number for tooltip
      productivity: item.productivity_score,
      activeTime: item.active_time_seconds,
      productiveTime: item.productive_time_seconds,
    }));
  }, [hourlyData]);

  // Custom tooltip - shows exact hour
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
          <p className="text-sm font-medium text-gray-900 dark:text-white mb-2">{data.hour}</p>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            Productivity: <span className="font-medium text-gray-900 dark:text-white">{data.productivity}%</span>
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            Active Time: <span className="font-medium text-gray-900 dark:text-white">{formatTime(data.activeTime)}</span>
          </p>
          <p className="text-xs text-gray-600 dark:text-gray-400">
            Productive Time: <span className="font-medium text-gray-900 dark:text-white">{formatTime(data.productiveTime)}</span>
          </p>
        </div>
      );
    }
    return null;
  };

  // Spaced X-axis labels: show every 3rd hour to prevent clutter
  const tickFormatter = (value: string, index: number) => {
    const hourNumber = chartData[index]?.hourNumber;
    // Show labels for: 12 AM (0), 3 AM (3), 6 AM (6), 9 AM (9), 12 PM (12), 3 PM (15), 6 PM (18), 9 PM (21)
    if (hourNumber !== undefined && [0, 3, 6, 9, 12, 15, 18, 21].includes(hourNumber)) {
      return value;
    }
    return '';
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="animate-pulse">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-48 mb-2"></div>
          <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-64 mb-6"></div>
          <div className="h-64 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </div>
    );
  }

  if (!chartData || chartData.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="mb-4">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Hourly Productivity Trend</h3>
          <p className="text-sm text-gray-600 dark:text-gray-400">Today's activity by hour</p>
        </div>
        <div className="h-64 flex items-center justify-center text-gray-500 dark:text-gray-400">
          <p>No activity data for today</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <div className="mb-4">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Hourly Productivity Trend</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">Today's activity by hour</p>
      </div>
      
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="colorProductivity" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" strokeOpacity={0.5} />
            <XAxis 
              dataKey="hour" 
              tick={{ fontSize: 12, fill: '#6b7280' }}
              stroke="#6b7280"
              tickFormatter={tickFormatter}
            />
            <YAxis 
              tick={{ fontSize: 12, fill: '#6b7280' }}
              stroke="#6b7280"
              domain={[0, 100]}
              label={{ value: 'Productivity %', angle: -90, position: 'insideLeft', fontSize: 12, fill: '#6b7280' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area 
              type="monotone" 
              dataKey="productivity" 
              stroke="#3b82f6" 
              fillOpacity={1}
              fill="url(#colorProductivity)"
              strokeWidth={2}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
