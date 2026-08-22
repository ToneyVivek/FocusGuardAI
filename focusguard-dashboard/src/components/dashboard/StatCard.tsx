/**
 * StatCard Component
 * Displays a statistic with title, value, icon, and optional subtitle
 * Includes skeleton loading state and change indicator
 */
import React from 'react';
import { type LucideIcon, ArrowUp, ArrowDown, Minus } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  subtitle?: string;
  change?: string;
  changeDirection?: 'up' | 'down' | 'neutral';
  isLoading?: boolean;
  className?: string;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  icon: Icon,
  subtitle,
  change,
  changeDirection = 'neutral',
  isLoading = false,
  className = '',
}) => {
  if (isLoading) {
    return (
      <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 ${className}`}>
        <div className="animate-pulse">
          <div className="flex items-center justify-between mb-4">
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
            <div className="h-10 w-10 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
          </div>
          <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-3/4 mb-2"></div>
          {subtitle && <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>}
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 hover:shadow-md transition-shadow duration-200 ${className}`}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</h3>
        <div className="p-2.5 bg-blue-50 dark:bg-gray-700 rounded-lg">
          <Icon size={20} className="text-blue-600 dark:text-blue-400" />
        </div>
      </div>
      <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{value}</div>
      {subtitle && <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{subtitle}</p>}
      {change && change !== '-' && (
        <div className={`flex items-center gap-1 text-sm font-medium ${
          changeDirection === 'up' ? 'text-green-600 dark:text-green-400' : 
          changeDirection === 'down' ? 'text-red-600 dark:text-red-400' : 
          'text-gray-500 dark:text-gray-400'
        }`}>
          {changeDirection === 'up' && <ArrowUp size={16} />}
          {changeDirection === 'down' && <ArrowDown size={16} />}
          {changeDirection === 'neutral' && <Minus size={16} />}
          <span>vs previous period</span>
        </div>
      )}
    </div>
  );
};
