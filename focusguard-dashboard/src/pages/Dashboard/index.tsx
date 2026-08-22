/**
 * Dashboard Page
 * Main dashboard with statistics, recent activity, top websites, and productivity summary
 */
import React from 'react';
import { DashboardHeader } from '../../components/dashboard/DashboardHeader';
import { TodayProductivity } from '../../components/dashboard/TodayProductivity';
import { HourlyProductivityChart } from '../../components/dashboard/HourlyProductivityChart';
import { DashboardStats } from '../../components/dashboard/DashboardStats';
import { RecentActivity } from '../../components/dashboard/RecentActivity';
import { TopWebsites } from '../../components/dashboard/TopWebsites';
import { ProductivitySummary } from '../../components/dashboard/ProductivitySummary';

export const DashboardPage: React.FC = () => {
  return (
    <div className="min-h-0">
      <DashboardHeader />
      <TodayProductivity />
      <HourlyProductivityChart />
      
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Overall Analytics</h2>
      </div>
      
      <DashboardStats />
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-8">
        <RecentActivity />
        <TopWebsites />
      </div>
      
      <ProductivitySummary />
    </div>
  );
};
