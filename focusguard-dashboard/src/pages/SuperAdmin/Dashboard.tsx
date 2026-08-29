/**
 * Super Admin Dashboard Page
 * Platform-wide dashboard for Super Admin role
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, UserCheck, Clock, Shield, Plus, List, FileText, RefreshCw } from 'lucide-react';
import { superAdminService } from '../../services/superAdmin';
import type { SuperAdminAnalytics, AuditLog, SuperAdminOrganization } from '../../types';

export const SuperAdminDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<SuperAdminAnalytics | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [organizations, setOrganizations] = useState<SuperAdminOrganization[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const [analyticsData, logsData, orgsData] = await Promise.all([
        superAdminService.getAnalytics(),
        superAdminService.getAuditLogs({ limit: 4 }),
        superAdminService.getOrganizations({ limit: 100 }),
      ]);
      
      setAnalytics(analyticsData);
      setAuditLogs(logsData.items);
      setOrganizations(orgsData.items);
    } catch (err) {
      setError('Failed to load dashboard data');
      console.error('Error fetching dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getStatusCount = (status: string) => {
    return organizations.filter(org => org.status === status).length;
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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Super Admin Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Platform-wide overview and management</p>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
        >
          <RefreshCw size={16} className="text-gray-600 dark:text-gray-300" />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      {analytics && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <KPICard
            title="Total Organizations"
            value={analytics.organizations}
            icon={<Building2 className="text-blue-600 dark:text-blue-400" />}
            color="blue"
          />
          <KPICard
            title="Organization Requests"
            value={analytics.organization_requests}
            subtitle="Pending review"
            icon={<Clock className="text-yellow-600 dark:text-yellow-400" />}
            color="yellow"
            onClick={() => navigate('/super-admin/organization-requests')}
          />
          <KPICard
            title="Total Admins"
            value={analytics.admins}
            icon={<UserCheck className="text-green-600 dark:text-green-400" />}
            color="green"
          />
          <KPICard
            title="Total Employees"
            value={analytics.employees}
            icon={<Users className="text-purple-600 dark:text-purple-400" />}
            color="purple"
          />
        </div>
      )}

      {/* Organization Status Overview */}
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6 mb-8">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Organization Status Overview</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatusCard status="ACTIVE" count={getStatusCount('ACTIVE')} color="green" />
          <StatusCard status="PENDING" count={getStatusCount('PENDING')} color="yellow" />
          <StatusCard status="SUSPENDED" count={getStatusCount('SUSPENDED')} color="red" />
          <StatusCard status="ARCHIVED" count={getStatusCount('ARCHIVED')} color="gray" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Recent Activity */}
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Activity</h2>
            <button
              onClick={() => navigate('/super-admin/audit-logs')}
              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 text-sm"
            >
              View All
            </button>
          </div>
          {auditLogs.length > 0 ? (
            <div className="space-y-3">
              {auditLogs.map((log) => (
                <ActivityItem key={log.id} log={log} />
              ))}
            </div>
          ) : (
            <p className="text-gray-500 dark:text-gray-400 text-sm">No recent activity</p>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            <QuickActionButton
              icon={<Plus size={20} />}
              label="Create Organization"
              onClick={() => navigate('/super-admin/organizations', { state: { showCreateModal: true } })}
            />
            <QuickActionButton
              icon={<List size={20} />}
              label="View Organizations"
              onClick={() => navigate('/super-admin/organizations')}
            />
            <QuickActionButton
              icon={<Users size={20} />}
              label="View Admins"
              onClick={() => navigate('/super-admin/admins')}
            />
            <QuickActionButton
              icon={<FileText size={20} />}
              label="View Audit Logs"
              onClick={() => navigate('/super-admin/audit-logs')}
            />
          </div>
        </div>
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
  subtitle?: string;
  onClick?: () => void;
}

const KPICard: React.FC<KPICardProps> = ({ title, value, icon, color, subtitle, onClick }) => {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200',
    yellow: 'bg-yellow-50 border-yellow-200',
    green: 'bg-green-50 border-green-200',
    purple: 'bg-purple-50 border-purple-200',
  };

  return (
    <div 
      className={`bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6 ${onClick ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 dark:text-gray-400 text-sm">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">{value}</p>
          {subtitle && <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

// Status Card Component
interface StatusCardProps {
  status: string;
  count: number;
  color: 'green' | 'yellow' | 'red' | 'gray';
}

const StatusCard: React.FC<StatusCardProps> = ({ status, count, color }) => {
  const colorClasses = {
    green: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800',
    yellow: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800',
    red: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800',
    gray: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-slate-700 dark:text-gray-300 dark:border-slate-600',
  };

  return (
    <div className={`p-4 rounded-lg border ${colorClasses[color]}`}>
      <p className="text-2xl font-bold">{count}</p>
      <p className="text-sm mt-1">{status}</p>
    </div>
  );
};

// Activity Item Component
interface ActivityItemProps {
  log: AuditLog;
}

const ActivityItem: React.FC<ActivityItemProps> = ({ log }) => {
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex items-start gap-3 p-3 bg-gray-50 dark:bg-slate-700 rounded-lg">
      <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
        <Shield size={16} className="text-blue-600 dark:text-blue-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-sm font-medium text-gray-900 dark:text-white">{log.user_name || 'Unknown User'}</p>
          <span className="text-xs text-gray-500 dark:text-gray-400">ID: {log.user_id}</span>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs text-gray-600 dark:text-gray-400">{log.organization_name || 'System'}</p>
          {log.organization_id && <span className="text-xs text-gray-400 dark:text-gray-500">ID: {log.organization_id}</span>}
        </div>
        <p className="text-sm font-medium text-gray-900 dark:text-white">{log.action}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{log.audit_metadata}</p>
        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{formatDate(log.created_at)}</p>
      </div>
    </div>
  );
};

// Quick Action Button Component
interface QuickActionButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}

const QuickActionButton: React.FC<QuickActionButtonProps> = ({ icon, label, onClick }) => {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors border border-gray-200 dark:border-slate-600"
    >
      {icon}
      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
    </button>
  );
};
