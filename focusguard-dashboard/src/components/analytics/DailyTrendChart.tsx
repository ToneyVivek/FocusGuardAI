/**
 * DailyTrendChart Component
 * Displays daily productivity trend as a line chart
 * Aggregates data from timeline in frontend
 */
import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { parseToLocalDateString, formatDateShort, getDatesInRange, getDayName, getMonthWeekInfo, formatDateForAPI, getAggregationLevel } from '../../utils/dateUtils';
import { AlertCircle, TrendingUp } from 'lucide-react';
import { dashboardService } from '../../services/dashboard';
import type { DateRange } from './DateRangeFilter';
import { getDateRangeParams } from './DateRangeFilter';
import { DEFAULT_TIMELINE_LIMIT } from '../../constants/api';
import { normalizeProductivity } from '../../utils/productivity';

interface DailyTrendChartProps {
  dateRange: DateRange;
  customStartDate?: string;
  customEndDate?: string;
}

export const DailyTrendChart: React.FC<DailyTrendChartProps> = ({
  dateRange,
  customStartDate,
  customEndDate,
}) => {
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
    const dateMap = new Map<string, {
      productive: number;
      neutral: number;
      non_productive: number;
      sessions: number;
    }>();

    timeline.items.forEach((item) => {
      const date = parseToLocalDateString(item.start_time);
      const existing = dateMap.get(date) || { productive: 0, neutral: 0, non_productive: 0, sessions: 0 };

      const productivity = normalizeProductivity(item.productivity);
      
      if (productivity === 'PRODUCTIVE') {
        existing.productive += item.duration_seconds;
      } else if (productivity === 'NON_PRODUCTIVE') {
        existing.non_productive += item.duration_seconds;
      } else {
        existing.neutral += item.duration_seconds;
      }
      
      existing.sessions += 1;
      dateMap.set(date, existing);
    });

    // Use aggregation level to determine how to display data
    if (aggregationLevel === 'hourly') {
      // Hourly aggregation (Today, Yesterday, or 1-2 day custom range)
      const hourMap = new Map<string, {
        productive: number;
        neutral: number;
        non_productive: number;
        sessions: number;
      }>();

      timeline.items.forEach((item) => {
        const date = parseToLocalDateString(item.start_time);
        const hour = new Date(item.start_time).getHours();
        const key = `${date}-${hour}`;
        const existing = hourMap.get(key) || { productive: 0, neutral: 0, non_productive: 0, sessions: 0 };

        const productivity = normalizeProductivity(item.productivity);
        if (productivity === 'PRODUCTIVE') {
          existing.productive += item.duration_seconds;
        } else if (productivity === 'NON_PRODUCTIVE') {
          existing.non_productive += item.duration_seconds;
        } else {
          existing.neutral += item.duration_seconds;
        }
        existing.sessions += 1;
        hourMap.set(key, existing);
      });

      return Array.from(hourMap.entries())
        .map(([key, values]) => {
          const [date, hour] = key.split('-');
          const hourNum = parseInt(hour);
          const ampm = hourNum >= 12 ? 'PM' : 'AM';
          const displayHour = hourNum % 12 || 12;
          return {
            date: `${displayHour} ${ampm}`,
            fullDate: `${formatDateShort(date)} ${displayHour} ${ampm}`,
            productive: Math.round(values.productive / 60),
            neutral: Math.round(values.neutral / 60),
            non_productive: Math.round(values.non_productive / 60),
            sessions: values.sessions,
          };
        })
        .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());
    }

    if (aggregationLevel === 'weekly') {
      // Weekly aggregation (Last 30 Days, This Month, or 15-60 day custom range)
      const weekMap = new Map<number, {
        productive: number;
        neutral: number;
        non_productive: number;
        sessions: number;
        weekStart: string;
        weekEnd: string;
      }>();

      dateMap.forEach((values, date) => {
        const weekInfo = getMonthWeekInfo(date, start_date, end_date);
        const existing = weekMap.get(weekInfo.weekNumber) || {
          productive: 0,
          neutral: 0,
          non_productive: 0,
          sessions: 0,
          weekStart: weekInfo.weekStart,
          weekEnd: weekInfo.weekEnd,
        };

        existing.productive += values.productive;
        existing.neutral += values.neutral;
        existing.non_productive += values.non_productive;
        existing.sessions += values.sessions;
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
            productive: 0,
            neutral: 0,
            non_productive: 0,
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
          productive: Math.round(values.productive / 60),
          neutral: Math.round(values.neutral / 60),
          non_productive: Math.round(values.non_productive / 60),
          sessions: values.sessions,
        }))
        .sort((a, b) => parseInt(a.date.substring(1)) - parseInt(b.date.substring(1)));
    }

    if (aggregationLevel === 'monthly') {
      // Monthly aggregation (61+ day custom range)
      const monthMap = new Map<string, {
        productive: number;
        neutral: number;
        non_productive: number;
        sessions: number;
      }>();

      dateMap.forEach((values, date) => {
        const monthKey = date.substring(0, 7); // YYYY-MM
        const existing = monthMap.get(monthKey) || { productive: 0, neutral: 0, non_productive: 0, sessions: 0 };
        existing.productive += values.productive;
        existing.neutral += values.neutral;
        existing.non_productive += values.non_productive;
        existing.sessions += values.sessions;
        monthMap.set(monthKey, existing);
      });

      return Array.from(monthMap.entries())
        .map(([monthKey, values]) => {
          const date = new Date(monthKey + '-01');
          return {
            date: date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
            fullDate: date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
            productive: Math.round(values.productive / 60),
            neutral: Math.round(values.neutral / 60),
            non_productive: Math.round(values.non_productive / 60),
            sessions: values.sessions,
          };
        })
        .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());
    }

    // Daily aggregation (Last 7 Days, or 3-14 day custom range)
    if (dateRange === 'last7days') {
      const allDates = getDatesInRange(start_date, end_date);
      
      return allDates.map(date => {
        const values = dateMap.get(date) || { productive: 0, neutral: 0, non_productive: 0, sessions: 0 };
        return {
          date: getDayName(date),
          fullDate: date,
          productive: Math.round(values.productive / 60),
          neutral: Math.round(values.neutral / 60),
          non_productive: Math.round(values.non_productive / 60),
          sessions: values.sessions,
        };
      });
    }

    // Default daily aggregation for other cases
    const sortedData = Array.from(dateMap.entries())
      .map(([date, values]) => ({
        date: formatDateShort(date),
        fullDate: date,
        productive: Math.round(values.productive / 60),
        neutral: Math.round(values.neutral / 60),
        non_productive: Math.round(values.non_productive / 60),
        sessions: values.sessions,
      }))
      .sort((a, b) => new Date(a.fullDate).getTime() - new Date(b.fullDate).getTime());

    return sortedData;
  }, [timeline, start_date, end_date, dateRange, aggregationLevel]);

  const chartTitle = useMemo(() => {
    switch (aggregationLevel) {
      case 'hourly':
        return 'Hourly Productivity Trend';
      case 'daily':
        return 'Daily Productivity Trend';
      case 'weekly':
        return 'Weekly Productivity Trend';
      case 'monthly':
        return 'Monthly Productivity Trend';
      default:
        return 'Productivity Trend';
    }
  }, [aggregationLevel]);

  const formatMinutes = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const fullDate = payload[0]?.payload?.fullDate || label;
      return (
        <div className="bg-white dark:bg-gray-800 p-3 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700">
          <p className="font-medium text-gray-900 dark:text-white mb-2">{fullDate}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} className="text-sm text-gray-600 dark:text-gray-400" style={{ color: entry.color }}>
              {entry.name}: {formatMinutes(entry.value)}
            </p>
          ))}
        </div>
      );
    }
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
          <p className="text-gray-500 dark:text-gray-400 mb-4">Unable to load trend data</p>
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
          <TrendingUp size={48} className="text-gray-300 dark:text-gray-500 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400">No trend data available for the selected period</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">{chartTitle}</h2>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} role="img" aria-label={`${chartTitle} line chart`}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis tickFormatter={(value) => formatMinutes(value)} />
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            verticalAlign="top" 
            height={36}
            wrapperStyle={{ paddingBottom: '8px' }}
          />
          <Line 
            type="monotone" 
            dataKey="productive" 
            stroke="#22c55e" 
            strokeWidth={2}
            dot={{ r: 5, fill: '#22c55e', strokeWidth: 2 }}
            activeDot={{ r: 7, fill: '#22c55e', strokeWidth: 2 }}
            name="Productive"
          />
          <Line 
            type="monotone" 
            dataKey="neutral" 
            stroke="#eab308" 
            strokeWidth={2}
            dot={{ r: 5, fill: '#eab308', strokeWidth: 2 }}
            activeDot={{ r: 7, fill: '#eab308', strokeWidth: 2 }}
            name="Neutral"
          />
          <Line 
            type="monotone" 
            dataKey="non_productive" 
            stroke="#ef4444" 
            strokeWidth={2}
            dot={{ r: 5, fill: '#ef4444', strokeWidth: 2 }}
            activeDot={{ r: 7, fill: '#ef4444', strokeWidth: 2 }}
            name="Non-Productive"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
