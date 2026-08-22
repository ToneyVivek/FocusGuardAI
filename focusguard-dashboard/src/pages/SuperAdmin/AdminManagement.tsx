/**
 * Super Admin Admin Management Page
 * Manage admins across organizations
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Building2, Users, Key, Power, Mail, Crown, Plus, RefreshCw } from 'lucide-react';
import { superAdminService } from '../../services/superAdmin';
import type { SuperAdminOrganization, User, OrganizationStatus } from '../../types';
import { Pagination } from '../../components/common/Pagination';

export const SuperAdminAdminManagementPage: React.FC = () => {
  const [organizations, setOrganizations] = useState<SuperAdminOrganization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<SuperAdminOrganization | null>(null);
  const [admins, setAdmins] = useState<User[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [orgCurrentPage, setOrgCurrentPage] = useState(1);
  const [orgTotalPages, setOrgTotalPages] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const searchTimeoutRef = useRef<number | null>(null);

  // Modal states
  const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showPromoteModal, setShowPromoteModal] = useState(false);

  // Selected admin for actions
  const [selectedAdmin, setSelectedAdmin] = useState<User | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);

  const fetchOrganizations = useCallback(async () => {
    try {
      const data = await superAdminService.getOrganizations({ 
        page: orgCurrentPage, 
        limit: 9,
        search: debouncedSearchQuery || undefined
      });
      setOrganizations(data.items);
      setOrgTotalPages(data.total_pages);
      if (data.items.length > 0 && !selectedOrg) {
        setSelectedOrg(data.items[0]);
      }
    } catch (err) {
      setError('Failed to load organizations');
      console.error('Error fetching organizations:', err);
    }
  }, [orgCurrentPage, selectedOrg, debouncedSearchQuery]);

  const fetchAdmins = async (orgId: number) => {
    try {
      const data = await superAdminService.getOrganizationAdmins(orgId);
      setAdmins(data.items);
    } catch (err) {
      setError('Failed to load admins');
      console.error('Error fetching admins:', err);
    }
  };

  const fetchEmployees = async (orgId: number) => {
    try {
      const data = await superAdminService.getOrganizationEmployees(orgId);
      setEmployees(data.items);
    } catch (err) {
      console.error('Error fetching employees:', err);
    }
  };

  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      await fetchOrganizations();
      setLoading(false);
    };
    loadData();
  }, [fetchOrganizations]);

  const handleOrgPageChange = (page: number) => {
    setOrgCurrentPage(page);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
  };

  // Debounce search query
  useEffect(() => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setOrgCurrentPage(1);
    }, 400);

    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, [searchQuery]);

  useEffect(() => {
    if (selectedOrg) {
      fetchAdmins(selectedOrg.id);
      fetchEmployees(selectedOrg.id);
    }
  }, [selectedOrg]);

  const handleRefresh = async () => {
    setLoading(true);
    await fetchOrganizations();
    if (selectedOrg) {
      await fetchAdmins(selectedOrg.id);
      await fetchEmployees(selectedOrg.id);
    }
    setLoading(false);
  };

  const handleResetPassword = async (newPassword: string) => {
    if (!selectedAdmin) return;
    try {
      await superAdminService.resetAdminPassword(selectedAdmin.id, newPassword);
      setShowResetPasswordModal(false);
      setSelectedAdmin(null);
      setSuccessMessage('Password reset successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Failed to reset password');
      console.error('Error resetting password:', err);
    }
  };

  const handleStatusChange = async (is_active: boolean) => {
    if (!selectedAdmin) return;
    try {
      await superAdminService.updateAdminStatus(selectedAdmin.id, is_active);
      setShowStatusModal(false);
      setSelectedAdmin(null);
      fetchAdmins(selectedOrg!.id);
    } catch (err) {
      setError('Failed to update admin status');
      console.error('Error updating status:', err);
    }
  };

  const handleTransferOwnership = async (newOwnerId: number) => {
    if (!selectedOrg) return;
    try {
      await superAdminService.transferOwnership(selectedOrg.id, newOwnerId);
      setShowTransferModal(false);
      fetchOrganizations();
      fetchAdmins(selectedOrg.id);
      setSuccessMessage('Ownership transferred successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Failed to transfer ownership');
      console.error('Error transferring ownership:', err);
    }
  };

  const handleResendInvitation = async (adminId: number) => {
    try {
      await superAdminService.resendAdminInvitation(adminId);
      setSuccessMessage('Invitation resent successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Failed to resend invitation');
      console.error('Error resending invitation:', err);
    }
  };

  const handleInviteAdmin = async (email: string) => {
    if (!selectedOrg) return;
    try {
      await superAdminService.inviteAdmin(selectedOrg.id, email);
      setShowInviteModal(false);
      fetchAdmins(selectedOrg.id);
      setSuccessMessage('Admin invited successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Failed to invite admin');
      console.error('Error inviting admin:', err);
    }
  };

  const handlePromoteEmployee = async (employeeId: number) => {
    if (!selectedOrg) return;
    try {
      await superAdminService.promoteEmployee(selectedOrg.id, employeeId);
      setShowPromoteModal(false);
      setSelectedEmployee(null);
      fetchEmployees(selectedOrg.id);
      fetchAdmins(selectedOrg.id);
      setSuccessMessage('Employee promoted to admin successfully');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError('Failed to promote employee');
      console.error('Error promoting employee:', err);
    }
  };

  const getStatusColor = (status: OrganizationStatus) => {
    const colors = {
      ACTIVE: 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800',
      PENDING: 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800',
      SUSPENDED: 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800',
      ARCHIVED: 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-slate-700 dark:text-gray-300 dark:border-slate-600',
    };
    return colors[status];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-0">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Admin Management</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Manage admins across organizations</p>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-slate-700 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
        >
          <RefreshCw size={16} className="text-gray-600 dark:text-gray-300" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-800 dark:text-red-400">{error}</p>
          <button onClick={() => setError(null)} className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-sm mt-2">
            Dismiss
          </button>
        </div>
      )}
      {successMessage && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4 mb-6">
          <p className="text-green-800 dark:text-green-400">{successMessage}</p>
          <button onClick={() => setSuccessMessage(null)} className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300 text-sm mt-2">
            Dismiss
          </button>
        </div>
      )}

      {/* Organization Selector */}
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Select Organization</h2>
          <input
            type="text"
            placeholder="Search organizations..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="px-4 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 w-64"
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {organizations.map((org) => (
            <button
              key={org.id}
              onClick={() => setSelectedOrg(org)}
              className={`p-4 rounded-lg border-2 text-left transition-colors ${
                selectedOrg?.id === org.id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-slate-600 hover:border-gray-300 dark:hover:border-slate-500'
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <Building2 size={20} className="text-blue-600 dark:text-blue-400" />
                <span className="font-medium text-gray-900 dark:text-white">{org.organization_name}</span>
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                <p>ID: {org.id}</p>
                <p>Status: <span className={`px-2 py-0.5 text-xs rounded-full border ${getStatusColor(org.status)}`}>{org.status}</span></p>
              </div>
            </button>
          ))}
        </div>
        
        {organizations.length === 0 && (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">
            <Building2 size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p>No organizations found</p>
          </div>
        )}
        
        {/* Organization Pagination */}
        {orgTotalPages > 1 && (
          <Pagination
            currentPage={orgCurrentPage}
            totalPages={orgTotalPages}
            onPageChange={handleOrgPageChange}
          />
        )}
      </div>

      {selectedOrg && (
        <>
          {/* Admin Actions */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                Admins for {selectedOrg.organization_name}
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400">{admins.length} admin(s)</p>
            </div>
            <button
              onClick={() => setShowInviteModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              <Plus size={20} />
              Invite Admin
            </button>
          </div>

          {/* Admins Table */}
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden mb-6">
            {admins.length > 0 ? (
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
                      Owner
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
                  {admins.map((admin) => (
                    <tr key={admin.id} className="hover:bg-gray-50 dark:hover:bg-slate-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        <div className="flex items-center gap-2">
                          {admin.id === selectedOrg.owner_admin_id && <Crown size={16} className="text-yellow-500 dark:text-yellow-400" />}
                          {admin.full_name}
                        </div>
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
                        {admin.id === selectedOrg.owner_admin_id ? 'Yes' : 'No'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {new Date(admin.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            onClick={() => {
                              setSelectedAdmin(admin);
                              setShowResetPasswordModal(true);
                            }}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                            title="Reset Password"
                          >
                            <Key size={16} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedAdmin(admin);
                              setShowStatusModal(true);
                            }}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                            title={admin.is_active ? 'Deactivate' : 'Activate'}
                          >
                            <Power size={16} />
                          </button>
                          <button
                            onClick={() => handleResendInvitation(admin.id)}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                            title="Resend Invitation"
                          >
                            <Mail size={16} />
                          </button>
                          {admin.id !== selectedOrg.owner_admin_id && (
                            <button
                              onClick={() => {
                                setSelectedAdmin(admin);
                                setShowTransferModal(true);
                              }}
                              className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                              title="Transfer Ownership"
                            >
                              <Crown size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                <Users size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
                <p>No admins found for this organization</p>
              </div>
            )}
          </div>

          {/* Employees Section */}
          {employees.length > 0 && (
            <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden">
              <div className="p-6 border-b border-gray-200 dark:border-slate-700">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Employees ({employees.length})</h2>
              </div>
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
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => {
                            setSelectedEmployee(employee);
                            setShowPromoteModal(true);
                          }}
                          className="text-blue-600 dark:text-blue-400 hover:text-blue-900 dark:hover:text-blue-300"
                        >
                          Promote to Admin
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {showResetPasswordModal && selectedAdmin && (
        <ResetPasswordModal
          admin={selectedAdmin}
          onClose={() => {
            setShowResetPasswordModal(false);
            setSelectedAdmin(null);
          }}
          onSubmit={handleResetPassword}
        />
      )}

      {showStatusModal && selectedAdmin && (
        <StatusModal
          admin={selectedAdmin}
          onClose={() => {
            setShowStatusModal(false);
            setSelectedAdmin(null);
          }}
          onSubmit={handleStatusChange}
        />
      )}

      {showTransferModal && selectedAdmin && selectedOrg && (
        <TransferOwnershipModal
          organization={selectedOrg}
          currentOwner={admins.find(a => a.id === selectedOrg.owner_admin_id)}
          admins={admins}
          onClose={() => {
            setShowTransferModal(false);
            setSelectedAdmin(null);
          }}
          onSubmit={handleTransferOwnership}
        />
      )}

      {showInviteModal && (
        <InviteAdminModal
          onClose={() => setShowInviteModal(false)}
          onSubmit={handleInviteAdmin}
        />
      )}

      {showPromoteModal && selectedEmployee && (
        <PromoteEmployeeModal
          employee={selectedEmployee}
          onClose={() => {
            setShowPromoteModal(false);
            setSelectedEmployee(null);
          }}
          onSubmit={handlePromoteEmployee}
        />
      )}
    </div>
  );
};

// Reset Password Modal
interface ResetPasswordModalProps {
  admin: User;
  onClose: () => void;
  onSubmit: (password: string) => void;
}

const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({ admin, onClose, onSubmit }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      await onSubmit(password);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Reset Password</h2>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4 mb-4">
            <p className="font-medium text-gray-900 dark:text-white">{admin.full_name}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{admin.email}</p>
          </div>
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 text-red-800 dark:text-red-400 text-sm">
              {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              New Password *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Confirm Password *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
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
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// Status Modal
interface StatusModalProps {
  admin: User;
  onClose: () => void;
  onSubmit: (is_active: boolean) => void;
}

const StatusModal: React.FC<StatusModalProps> = ({ admin, onClose, onSubmit }) => {
  const newStatus = !admin.is_active;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {newStatus ? 'Activate Admin' : 'Deactivate Admin'}
          </h2>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
            <p className="font-medium text-gray-900 dark:text-white">{admin.full_name}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{admin.email}</p>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {newStatus
              ? 'This will allow the admin to access the platform.'
              : 'This will prevent the admin from accessing the platform.'}
          </p>
          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              onClick={() => onSubmit(newStatus)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              {newStatus ? 'Activate' : 'Deactivate'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Transfer Ownership Modal
interface TransferOwnershipModalProps {
  organization: SuperAdminOrganization;
  currentOwner: User | undefined;
  admins: User[];
  onClose: () => void;
  onSubmit: (newOwnerId: number) => void;
}

const TransferOwnershipModal: React.FC<TransferOwnershipModalProps> = ({
  organization,
  currentOwner,
  admins,
  onClose,
  onSubmit,
}) => {
  const [selectedNewOwner, setSelectedNewOwner] = useState<number | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  const eligibleAdmins = admins.filter(a => a.id !== organization.owner_admin_id);
  const newOwner = admins.find(a => a.id === selectedNewOwner);

  const handleSubmit = () => {
    if (selectedNewOwner) {
      setShowConfirmation(true);
    }
  };

  const confirmTransfer = () => {
    if (selectedNewOwner) {
      onSubmit(selectedNewOwner);
      setShowConfirmation(false);
    }
  };

  if (showConfirmation && newOwner) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
          <div className="p-6 border-b border-gray-200 dark:border-slate-700">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Transfer Ownership</h2>
          </div>
          <div className="p-6 space-y-4">
            <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
              <p className="text-sm text-gray-600 dark:text-gray-400">Organization</p>
              <p className="font-medium text-gray-900 dark:text-white">{organization.organization_name}</p>
            </div>
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
              <p className="text-sm text-blue-600 dark:text-blue-400">Current Owner</p>
              <p className="font-medium text-gray-900 dark:text-white">{currentOwner?.full_name || 'Unknown'}</p>
            </div>
            <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4">
              <p className="text-sm text-green-600 dark:text-green-400">New Owner</p>
              <p className="font-medium text-gray-900 dark:text-white">{newOwner.full_name}</p>
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              This will transfer the organization's ownership. The current owner will remain as an admin.
            </p>
            <div className="flex justify-end gap-3 pt-4">
              <button
                onClick={() => setShowConfirmation(false)}
                className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={confirmTransfer}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Transfer Ownership
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Transfer Ownership</h2>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">Organization</p>
            <p className="font-medium text-gray-900 dark:text-white">{organization.organization_name}</p>
          </div>
          <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4">
            <p className="text-sm text-blue-600 dark:text-blue-400">Current Owner</p>
            <p className="font-medium text-gray-900 dark:text-white">{currentOwner?.full_name || 'Unknown'}</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Transfer ownership to:
            </label>
            <select
              value={selectedNewOwner || ''}
              onChange={(e) => setSelectedNewOwner(e.target.value ? parseInt(e.target.value) : null)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-700 text-gray-900 dark:text-white rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Select admin...</option>
              {eligibleAdmins.map((admin) => (
                <option key={admin.id} value={admin.id}>
                  {admin.full_name} ({admin.email})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!selectedNewOwner}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Transfer Ownership
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Invite Admin Modal
interface InviteAdminModalProps {
  onClose: () => void;
  onSubmit: (email: string) => void;
}

const InviteAdminModal: React.FC<InviteAdminModalProps> = ({ onClose, onSubmit }) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await onSubmit(email);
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

// Promote Employee Modal
interface PromoteEmployeeModalProps {
  employee: User;
  onClose: () => void;
  onSubmit: (employeeId: number) => void;
}

const PromoteEmployeeModal: React.FC<PromoteEmployeeModalProps> = ({ employee, onClose, onSubmit }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4">
        <div className="p-6 border-b border-gray-200 dark:border-slate-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Promote Employee to Admin</h2>
        </div>
        <div className="p-6 space-y-4">
          <div className="bg-gray-50 dark:bg-slate-700 rounded-lg p-4">
            <p className="font-medium text-gray-900 dark:text-white">{employee.full_name}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">{employee.email}</p>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            This will promote the employee to admin role, giving them administrative privileges.
          </p>
          <div className="flex justify-end gap-3 pt-4">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              onClick={() => onSubmit(employee.id)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Promote
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
