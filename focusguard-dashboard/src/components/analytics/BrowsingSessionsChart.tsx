/**
 * BrowsingSessionsChart Component
 * Displays browsing sessions per day as a bar chart
 * Aggregates data from timeline in frontend
 */
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList, Cell } from 'recharts';
import { parseToLocalDateString, formatDateShort, getDatesInRange, getDayName, getMonthWeekInfo, formatDateForAPI, getAggregationLevel } from '../../utils/dateUtils';
import { AlertCircle, Activity } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import type { DateRange } from './DateRangeFilter';
import { getDateRangeParams } from './DateRangeFilter';
import { DEFAULT_TIMELINE_LIMIT } from '../../constants/api';

interface BrowsingSessionsChartProps {
  dateRange: DateRange;
  customStartDate?: string;
  customEndDate?: string;
}

export const BrowsingSessionsChart: React.FC<BrowsingSessionsChartProps> = ({
  dateRange,
  customStartDate,
  customEndDate,
}) => {
  const [hoveredIndex, setHoveredIndex] = React.useState<number | null>(null);
  const { start_date, end_date } = getDateRangeParams(dateRange, customStartDate, customEndDate);

  const { data: timeline, isLoading, error } = useQuery({
    queryKey: ['analytics', 'timeline', dateRange, customStartDate, customEndDate],
    queryFn: () => dashboardService.getUserTimeline(DEFAULT_TIMELINE_LIMIT, start_date, end_date),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const aggregationLevel = useMemo(() => {
    if (!start_date || !end_date) return 'daily';
    if (dateRange === 'today' || dateRange === 'yesterday') return 'hourly';
    if (dateRange === 'last7days') return 'daily';
    if (dateRange === 'last30days' || dateRange === 'thisMonth') return 'weekly';
    if (dateRange === 'custom') return getAggregationLevel(start_date, end_date);
    return 'daily';
  }, [dateRange, start_date, end_date]);

  const chartData = useMemo(() => {
    if (!timeline?.items || timeline.items.length === 0) return [];
    if (!start_date || !end_date) return [];

    // Aggregate timeline data by date
    const dateMap = new Map<string, number>();

    timeline.items.forEach((item) => {
      const date = parseToLocalDateString(item.start_time);
      dateMap.set(date, (dateMap.get(date) || 0) + 1);
    });

    // Use aggregation level to determine how to display data
    if (aggregationLevel === 'hourly') {
      // Hourly aggregation (Today, Yesterday, or 1-2 day custom range)
      const hourMap = new Map<string, number>();

      timeline.items.forEach((item) => {
        const date = parseToLocalDateString(item.start_time);
        const hour = new Date(item.start_time).getHours();
        const key = `${date}-${hour}`;
        hourMap.set(key, (hourMap.get(key) || 0) + 1);
      });

      return Array.from(hourMap.entries())
        .map(([key, sessions]) => {
          const [date, hour] = key.split('-');
          const hourNum = parseInt(hour);
          const ampm = hourNum >= 12 ? 'PM' : 'AM';
          const displayHour = hourNum % 12 || 12;
          return {
            date: `${displayHour} ${ampm}`,
            fullDate: `${formatDateShort(date)} ${displayHour} ${ampm}`,
            sessions,
          };
        })
        .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());
    }

    if (aggregationLevel === 'weekly') {
      // Weekly aggregation (Last 30 Days, This Month, or 15-60 day custom range)
      const weekMap = new Map<number, { sessions: number; weekStart: string; weekEnd: string }>();

      dateMap.forEach((sessions, date) => {
        const weekInfo = getMonthWeekInfo(date, start_date, end_date);
        const existing = weekMap.get(weekInfo.weekNumber) || {
          sessions: 0,
          weekStart: weekInfo.weekStart,
          weekEnd: weekInfo.weekEnd,
        };

        existing.sessions += sessions;
        weekMap.set(weekInfo.weekNumber, existing);
      });

      // Ensure all weeks are represented
      const startDateObj = new Date(start_date);
      const endDateObj = new Date(end_date);
      const totalDays = Math.floor((endDateObj.getTime() - startDateObj.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      const totalWeeks = Math.ceil(totalDays / 7);
      for (let i = 1; i <= totalWeeks; i++) {
        if (!weekMap.has(i)) {
          const weekStart = new Date(startDateObj);
          weekStart.setDate(startDateObj.getDate() + (i - 1) * 7);
          const weekEnd = new Date(weekStart);
          weekEnd.setDate(weekStart.getDate() + 6);
          if (weekEnd > endDateObj) {
            weekEnd.setTime(endDateObj.getTime());
          }

          weekMap.set(i, {
            sessions: 0,
            weekStart: formatDateShort(formatDateForAPI(weekStart)),
            weekEnd: formatDateShort(formatDateForAPI(weekEnd)),
          });
        }
      }

      return Array.from(weekMap.entries())
        .map(([weekNumber, values]) => ({
          date: `W${weekNumber}`,
          fullDate: `${values.weekStart} – ${values.weekEnd}`,
          sessions: values.sessions,
        }))
        .sort((a, b) => parseInt(a.date.substring(1)) - parseInt(b.date.substring(1)));
    }

    if (aggregationLevel === 'monthly') {
      // Monthly aggregation (61+ day custom range)
      const monthMap = new Map<string, number>();

      dateMap.forEach((sessions, date) => {
        const monthKey = date.substring(0, 7); // YYYY-MM
        monthMap.set(monthKey, (monthMap.get(monthKey) || 0) + sessions);
      });

      return Array.from(monthMap.entries())
        .map(([monthKey, sessions]) => {
          const date = new Date(monthKey + '-01');
          return {
            date: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
            fullDate: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            sessions,
          };
        })
        .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());
    }

    // Daily aggregation (Last 7 Days, or 3-14 day custom range)
    if (dateRange === 'last7days') {
      const allDates = getDatesInRange(start_date, end_date);
      
      return allDates.map(date => ({
        date: getDayName(date),
        fullDate: date,
        sessions: dateMap.get(date) || 0,
      }));
    }

    // Default daily aggregation for other cases
    const sortedData = Array.from(dateMap.entries())
      .map(([date, sessions]) => ({
        date: formatDateShort(date),
        fullDate: date,
        sessions,
      }))
      .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());

    return sortedData;
  }, [timeline, start_date, end_date, dateRange, aggregationLevel]);

  const chartTitle = useMemo(() => {
    switch (aggregationLevel) {
      case 'hourly':
        return 'Browsing Sessions by Hour';
      case 'daily':
        return 'Browsing Sessions per Day';
      case 'weekly':
        return 'Browsing Sessions per Week';
      case 'monthly':
        return 'Browsing Sessions per Month';
      default:
        return 'Browsing Sessions';
    }
  }, [aggregationLevel]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const fullDate = payload[0]?.payload?.fullDate || label;
      const index = chartData.findIndex(item => item.date === label);
      if (index !== -1) {
        setHoveredIndex(index);
      }
      return (
        <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
          <p className="font-medium text-gray-900 dark:text-white mb-2">{fullDate}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Sessions: {payload[0].value}
          </p>
        </div>
      );
    }
    setHoveredIndex(null);
    return null;
  };

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{chartTitle}</h2>
        <div className="h-64 animate-pulse bg-gray-100 dark:bg-gray-700 rounded-lg"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{chartTitle}</h2>
        <div className="text-center py-12">
          <AlertCircle size={48} className="text-gray-300 dark:text-gray-500 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400 mb-4">Unable to load sessions data</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{chartTitle}</h2>
        <div className="text-center py-12">
          <Activity size={48} className="text-gray-300 dark:text-gray-500 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400">No session data available for the selected period</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{chartTitle}</h2>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} role="img" aria-label="Browsing sessions per day bar chart">
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="sessions" fill="#3b82f6" radius={[4, 4, 0, 0]}>
            {chartData.map((_, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={hoveredIndex === index ? "#60a5fa" : "#3b82f6"} 
              />
            ))}
            <LabelList dataKey="sessions" position="top" fontSize={12} fill="#6b7280" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
