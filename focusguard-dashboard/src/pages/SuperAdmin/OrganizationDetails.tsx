/**
 * Super Admin Organization Details Page
 * View and manage a specific organization
 */
import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Building2, Users, UserCheck, Mail, Calendar, MapPin, Clock, Shield, Plus, Edit } from 'lucide-react';
import { superAdminService } from '../../services/superAdmin';
import type { SuperAdminOrganization, User, OrganizationStatus } from '../../types';
import { Pagination } from '../../components/common/Pagination';

type Tab = 'overview' | 'admins' | 'employees';

export const SuperAdminOrganizationDetailsPage: React.FC = () => {
  const { orgId } = useParams<{ orgId: string }>();
  const navigate = useNavigate();
  const [organization, setOrganization] = useState<SuperAdminOrganization | null>(null);
  const [admins, setAdmins] = useState<User[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [adminCurrentPage, setAdminCurrentPage] = useState(1);
  const [adminTotalPages, setAdminTotalPages] = useState(1);
  const [employeeCurrentPage, setEmployeeCurrentPage] = useState(1);
  const [employeeTotalPages, setEmployeeTotalPages] = useState(1);

  const fetchOrganizationData = useCallback(async () => {
    if (!orgId) return;

    try {
      setLoading(true);
      setError(null);
      
      const [orgData, adminsData, employeesData] = await Promise.all([
        superAdminService.getOrganization(parseInt(orgId)),
        superAdminService.getOrganizationAdmins(parseInt(orgId), { page: adminCurrentPage, limit: 10 }),
        superAdminService.getOrganizationEmployees(parseInt(orgId), { page: employeeCurrentPage, limit: 10 }),
      ]);
      
      setOrganization(orgData);
      setAdmins(adminsData.items);
      setAdminTotalPages(adminsData.total_pages);
      setEmployees(employeesData.items);
      setEmployeeTotalPages(employeesData.total_pages);
    } catch (err) {
      setError('Failed to load organization data');
      console.error('Error fetching organization data:', err);
    } finally {
      setLoading(false);
    }
  }, [orgId, adminCurrentPage, employeeCurrentPage]);

  useEffect(() => {
    fetchOrganizationData();
  }, [fetchOrganizationData]);

  const handleAdminPageChange = (page: number) => {
    setAdminCurrentPage(page);
  };

  const handleEmployeePageChange = (page: number) => {
    setEmployeeCurrentPage(page);
  };

  const handleInviteSuccess = () => {
    setShowInviteModal(false);
    fetchOrganizationData();
  };

  const handleStatusChange = async (newStatus: OrganizationStatus) => {
    if (!orgId) return;

    try {
      await superAdminService.updateOrganizationStatus(parseInt(orgId), newStatus);
      setShowStatusModal(false);
      fetchOrganizationData();
    } catch (err) {
      setError('Failed to update organization status');
      console.error('Error updating status:', err);
    }
  };

  const handlePromoteEmployee = async (employeeId: number) => {
    if (!orgId) return;

    try {
      await superAdminService.promoteEmployee(parseInt(orgId), employeeId);
      fetchOrganizationData();
    } catch (err) {
      setError('Failed to promote employee');
      console.error('Error promoting employee:', err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error || !organization) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
        <p className="text-red-800 dark:text-red-400">{error || 'Organization not found'}</p>
        <button
          onClick={() => navigate('/super-admin/organizations')}
          className="mt-2 text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 underline"
        >
          Back to Organizations
        </button>
      </div>
    );
  }

  const getStatusColor = (status: OrganizationStatus) => {
    const colors = {
      ACTIVE: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800',
      PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800',
      SUSPENDED: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800',
      ARCHIVED: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-slate-700 dark:text-gray-300 dark:border-slate-600',
    };
    return colors[status];
  };

  return (
    <div className="min-h-0">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/super-admin/organizations')}
          className="flex items-center gap-2 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4"
        >
          <ArrowLeft size={20} />
          Back to Organizations
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{organization.organization_name}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">{organization.industry || 'No industry specified'}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 text-sm font-medium rounded-full border ${getStatusColor(organization.status)}`}>
              {organization.status}
            </span>
            <button
              onClick={() => setShowStatusModal(true)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-slate-600 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              <Edit size={16} className="text-gray-600 dark:text-gray-300" />
              Change Status
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-slate-700 mb-6">
        <nav className="flex gap-4">
          {(['overview', 'admins', 'employees'] as Tab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 border-b-2 font-medium transition-colors ${
                activeTab === tab
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <OverviewTab 
          organization={organization} 
          admins={admins} 
          employees={employees} 
          onInviteAdmin={() => setShowInviteModal(true)}
          onViewAdmins={() => setActiveTab('admins')}
          onViewEmployees={() => setActiveTab('employees')}
          onChangeStatus={() => setShowStatusModal(true)}
        />
      )}

      {activeTab === 'admins' && (
        <AdminsTab
          admins={admins}
          organizationId={organization.id}
          onInvite={() => setShowInviteModal(true)}
          onRefresh={fetchOrganizationData}
          currentPage={adminCurrentPage}
          totalPages={adminTotalPages}
          onPageChange={handleAdminPageChange}
        />
      )}

      {activeTab === 'employees' && (
        <EmployeesTab
          employees={employees}
          organizationId={organization.id}
          onPromote={handlePromoteEmployee}
          onRefresh={fetchOrganizationData}
          currentPage={employeeCurrentPage}
          totalPages={employeeTotalPages}
          onPageChange={handleEmployeePageChange}
        />
      )}

      {/* Invite Admin Modal */}
      {showInviteModal && (
        <InviteAdminModal
          organizationId={organization.id}
          onClose={() => setShowInviteModal(false)}
          onSuccess={handleInviteSuccess}
        />
      )}

      {/* Status Change Modal */}
      {showStatusModal && (
        <StatusChangeModal
          currentStatus={organization.status}
          onClose={() => setShowStatusModal(false)}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
};

// Overview Tab Component
interface OverviewTabProps {
  organization: SuperAdminOrganization;
  admins: User[];
  employees: User[];
  onInviteAdmin: () => void;
  onViewAdmins: () => void;
  onViewEmployees: () => void;
  onChangeStatus: () => void;
}

const OverviewTab: React.FC<OverviewTabProps> = ({ organization, admins, employees, onInviteAdmin, onViewAdmins, onViewEmployees, onChangeStatus }) => {
  return (
    <div className="space-y-6">
      {/* Organization Info */}
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Organization Information</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <InfoItem icon={<Building2 size={18} />} label="Name" value={organization.organization_name} />
          <InfoItem icon={<MapPin size={18} />} label="Address" value={organization.address || '-'} />
          <InfoItem icon={<Clock size={18} />} label="Timezone" value={organization.timezone || 'UTC'} />
          <InfoItem icon={<Calendar size={18} />} label="Created" value={new Date(organization.created_at).toLocaleDateString()} />
        </div>
        
        {/* Owner Information */}
        <div className="mt-6 pt-6 border-t border-gray-200 dark:border-slate-700">
          <h3 className="text-md font-semibold text-gray-900 dark:text-white mb-3">Owner</h3>
          {organization.owner_admin_name ? (
            <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                  <Shield size={20} className="text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{organization.owner_admin_name}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">{organization.owner_admin_email}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
              <p className="text-sm text-yellow-800 dark:text-yellow-400">No owner assigned</p>
            </div>
          )}
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <StatCard
          icon={<UserCheck size={24} className="text-blue-600 dark:text-blue-400" />}
          title="Admins"
          value={admins.length}
          color="blue"
        />
        <StatCard
          icon={<Users size={24} className="text-green-600 dark:text-green-400" />}
          title="Employees"
          value={employees.length}
          color="green"
        />
      </div>

      {/* Quick Actions */}
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Quick Actions</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <button onClick={onInviteAdmin} className="flex flex-col items-center gap-2 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors border border-gray-200 dark:border-slate-600">
            <Mail size={20} />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Invite Admin</span>
          </button>
          <button onClick={onViewAdmins} className="flex flex-col items-center gap-2 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors border border-gray-200 dark:border-slate-600">
            <Users size={20} />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">View Admins</span>
          </button>
          <button onClick={onViewEmployees} className="flex flex-col items-center gap-2 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors border border-gray-200 dark:border-slate-600">
            <Shield size={20} />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">View Employees</span>
          </button>
          <button onClick={onChangeStatus} className="flex flex-col items-center gap-2 p-4 bg-gray-50 dark:bg-slate-700 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-600 transition-colors border border-gray-200 dark:border-slate-600">
            <Edit size={20} />
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Change Status</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// Admins Tab Component
interface AdminsTabProps {
  admins: User[];
  organizationId: number;
  onInvite: () => void;
  onRefresh: () => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const AdminsTab: React.FC<AdminsTabProps> = ({ admins, organizationId: _orgId, onInvite, onRefresh: _refresh, currentPage, totalPages, onPageChange }) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Admins ({admins.length})</h2>
        <button
          onClick={onInvite}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus size={20} />
          Invite Admin
        </button>
      </div>

      {admins.length > 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-slate-700 border-b border-gray-200 dark:border-slate-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Created
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {admins.map((admin) => (
                <tr key={admin.id} className="hover:bg-gray-50 dark:hover:bg-slate-700">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                    {admin.full_name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                    {admin.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      admin.is_active
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                      {admin.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                    {new Date(admin.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {/* Admins Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-8 text-center text-gray-500 dark:text-gray-400">
          <UserCheck size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <p>No admins found</p>
          <button
            onClick={onInvite}
            className="mt-4 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline"
          >
            Invite the first admin
          </button>
        </div>
      )}
    </div>
  );
};

// Employees Tab Component
interface EmployeesTabProps {
  employees: User[];
  organizationId: number;
  onPromote: (employeeId: number) => void;
  onRefresh: () => void;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

const EmployeesTab: React.FC<EmployeesTabProps> = ({ employees, organizationId: _orgId, onPromote, onRefresh: _refresh, currentPage, totalPages, onPageChange }) => {
  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Employees ({employees.length})</h2>

      {employees.length > 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-slate-700 border-b border-gray-200 dark:border-slate-600">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-700">
              {employees.map((employee) => (
                <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-slate-700">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                    {employee.full_name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                    {employee.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      employee.is_active
                        ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                        : 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                    }`}>
                      {employee.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                    {new Date(employee.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {employee.role === 'EMPLOYEE' && (
                      <button
                        onClick={() => onPromote(employee.id)}
                        className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                      >
                        Promote to Admin
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {/* Employees Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={onPageChange}
          />
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-8 text-center text-gray-500 dark:text-gray-400">
          <Users size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
          <p>No employees found</p>
        </div>
      )}
    </div>
  );
};
const InfoItem: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3">
    <div className="text-gray-400 dark:text-gray-500">{icon}</div>
    <div>
      <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
      <p className="text-sm font-medium text-gray-900 dark:text-white">{value}</p>
    </div>
  </div>
);

const StatCard: React.FC<{ icon: React.ReactNode; title: string; value: number; color: string }> = ({
  icon,
  title,
  value,
  color,
}) => {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 dark:text-gray-400 text-sm">{title}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-2">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};


// Invite Admin Modal
interface InviteAdminModalProps {
  organizationId: number;
  onClose: () => void;
  onSuccess: () => void;
}

const InviteAdminModal: React.FC<InviteAdminModalProps> = ({ organizationId, onClose, onSuccess }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await superAdminService.inviteAdmin(organizationId, email);
      onSuccess();
    } catch (err) {
      setError('Failed to invite admin');
      console.error('Error inviting admin:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Invite Admin</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-red-800 dark:text-red-400 text-sm">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Admin Email *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-sm text-blue-800 dark:text-blue-400">
            <p>The invited admin will receive an email with setup instructions to complete their registration.</p>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Inviting...' : 'Send Invitation'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Status Change Modal
interface StatusChangeModalProps {
  currentStatus: OrganizationStatus;
  onClose: () => void;
  onStatusChange: (status: OrganizationStatus) => void;
}

const StatusChangeModal: React.FC<StatusChangeModalProps> = ({ currentStatus, onClose, onStatusChange }) => {
  const statuses: OrganizationStatus[] = ['ACTIVE', 'PENDING', 'SUSPENDED', 'ARCHIVED'];
  const [selectedStatus, setSelectedStatus] = useState<OrganizationStatus | null>(null);

  const handleStatusClick = (status: OrganizationStatus) => {
    if (status === currentStatus) return;
    
    if (status === 'ARCHIVED') {
      setSelectedStatus(status);
    } else {
      onStatusChange(status);
    }
  };

  const confirmArchive = () => {
    if (selectedStatus === 'ARCHIVED') {
      onStatusChange(selectedStatus);
      setSelectedStatus(null);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Change Organization Status</h2>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">Current status: <span className="font-medium dark:text-white">{currentStatus}</span></p>
          <div className="space-y-2">
            {statuses.map((status) => (
              <button
                key={status}
                onClick={() => handleStatusClick(status)}
                disabled={status === currentStatus}
                className="w-full px-4 py-3 text-left border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-white dark:disabled:hover:bg-slate-700"
              >
                {status}
              </button>
            ))}
          </div>
          {selectedStatus === 'ARCHIVED' && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 text-sm text-yellow-800 dark:text-yellow-400">
              <p className="font-medium mb-2">Archive Organization?</p>
              <p>This will archive the organization. Historical data will be preserved, but the organization will no longer be active.</p>
              <div className="flex justify-end gap-3 mt-4">
                <button
                  onClick={() => setSelectedStatus(null)}
                  className="px-3 py-1 border border-yellow-300 dark:border-yellow-700 rounded hover:bg-yellow-100 dark:hover:bg-yellow-900/30"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmArchive}
                  className="px-3 py-1 bg-yellow-600 text-white rounded hover:bg-yellow-700"
                >
                  Confirm Archive
                </button>
              </div>
            </div>
          )}
          {currentStatus === 'ARCHIVED' && selectedStatus !== 'ARCHIVED' && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 text-sm text-yellow-800 dark:text-yellow-400">
              <p>This organization is archived. You can reactivate it by changing the status to ACTIVE.</p>
            </div>
          )}
          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
