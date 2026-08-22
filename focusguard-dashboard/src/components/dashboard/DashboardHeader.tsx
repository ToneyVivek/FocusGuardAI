/**
 * DashboardHeader Component
 * Displays welcome message, organization name, and current date
 */
import React from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { formatDateForDisplay } from '../../utils/dateUtils';

export const DashboardHeader: React.FC = () => {
  const { user } = useAuth();
  
  const currentDate = formatDateForDisplay(new Date().toISOString());

  return (
    <div className="mb-8">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
        Welcome back, {user?.full_name || 'User'}
      </h1>
      <div className="flex items-center justify-between">
        <span className="text-gray-600 dark:text-gray-400">{currentDate}</span>
      </div>
    </div>
  );
};
