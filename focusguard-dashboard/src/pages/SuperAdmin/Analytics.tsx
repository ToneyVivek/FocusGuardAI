/**
 * Super Admin Platform Analytics Page
 * Platform-wide analytics and insights
 */
import React, { useEffect, useState, useCallback } from 'react';
import { BarChart3, Building2, Users, UserCheck, RefreshCw, TrendingUp } from 'lucide-react';
import { superAdminService } from '../../services/superAdmin';
import type { SuperAdminAnalytics, TopOrganization } from '../../types';
import { Pagination } from '../../components/common/Pagination';

export const SuperAdminAnalyticsPage: React.FC = () => {
  const [analytics, setAnalytics] = useState<SuperAdminAnalytics | null>(null);
  const [topOrganizations, setTopOrganizations] = useState<TopOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [analyticsData, topOrgsData] = await Promise.all([
        superAdminService.getAnalytics(),
        superAdminService.getTopOrganizations({ page: currentPage, limit: 10 }),
      ]);
      
      setAnalytics(analyticsData);
      setTopOrganizations(topOrgsData.items);
      setTotalPages(topOrgsData.total_pages);
    } catch (err) {
      setError('Failed to load analytics data');
      console.error('Error fetching analytics:', err);
    } finally {
      setLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">{error}</p>
        <button
          onClick={fetchData}
          className="mt-2 text-red-600 hover:text-red-800 underline"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Platform Analytics</h1>
          <p className="text-gray-600 mt-1">Platform-wide insights and metrics</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Platform Overview */}
      {analytics && (
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Platform Overview</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <KPICard
              title="Total Organizations"
              value={analytics.organizations}
              icon={<Building2 className="text-blue-600" />}
              color="blue"
            />
            <KPICard
              title="Pending Organizations"
              value={analytics.pending_requests}
              icon={<TrendingUp className="text-yellow-600" />}
              color="yellow"
            />
            <KPICard
              title="Total Admins"
              value={analytics.admins}
              icon={<UserCheck className="text-green-600" />}
              color="green"
            />
            <KPICard
              title="Total Employees"
              value={analytics.employees}
              icon={<Users className="text-purple-600" />}
              color="purple"
            />
          </div>
        </div>
      )}

      {/* Top Organizations */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Top Organizations</h2>
          <BarChart3 className="text-gray-400" size={20} />
        </div>
        
        {topOrganizations.length > 0 ? (
          <div>
            <div className="space-y-4">
              {(() => {
                const maxScore = Math.max(...topOrganizations.map(org => org.productivity_score || 0), 100);
                return topOrganizations.map((org, index) => (
                  <TopOrganizationItem
                    key={org.id}
                    organization={org}
                    rank={index + 1}
                    maxScore={maxScore}
                  />
                ));
              })()}
            </div>
            
            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        ) : (
          <div className="text-center py-8 text-gray-500">
            <Building2 size={48} className="mx-auto mb-4 text-gray-300" />
            <p>No organization data available</p>
          </div>
        )}
      </div>
    </div>
  );
};

// KPI Card Component
interface KPICardProps {
  title: string;
  value: number;
  icon: React.ReactNode;
  color: 'blue' | 'yellow' | 'green' | 'purple';
}

const KPICard: React.FC<KPICardProps> = ({ title, value, icon, color }) => {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    green: 'bg-green-50 border-green-200',
    purple: 'bg-purple-50 border-purple-200',
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-sm">{title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

// Top Organization Item Component
interface TopOrganizationItemProps {
  organization: TopOrganization;
  rank: number;
  maxScore: number;
}

const TopOrganizationItem: React.FC<TopOrganizationItemProps> = ({ organization, rank, maxScore }) => {
  const percentage = maxScore > 0 ? (organization.productivity_score || 0) / maxScore * 100 : 0;

  return (
    <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-lg">
      <div className="flex-shrink-0 w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold">
        {rank}
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-2">
          <p className="font-medium text-gray-900">{organization.organization_name}</p>
          <p className="text-sm text-gray-600">Productivity Score: {organization.productivity_score?.toFixed(1) || 0}</p>
        </div>
        <div className="flex items-center gap-2 mb-2">
          <p className="text-xs text-gray-500">{organization.employee_count || 0} employees</p>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </div>
  );
};
