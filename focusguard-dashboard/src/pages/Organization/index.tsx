/**
 * Organization Page - Employee Management
 * Admin-only page for managing organization employees
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { organizationService } from '../../services/organization';
import type { User, Invitation } from '../../types';
import { Search, Plus, Mail, User as UserIcon, UserCheck, UserX, Trash2, RefreshCw, Lock, Check, X } from 'lucide-react';
import { Pagination } from '../../components/common/Pagination';
import axios from '../../api/axios';

type ProductivitySortOption = 'default' | 'highest' | 'lowest';

interface PasswordResetRequest {
  id: number;
  user_id: number;
  organization_id: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'USED' | 'EXPIRED';
  requested_at: string;
  reviewed_at: string | null;
  reviewed_by: number | null;
  approved_at: string | null;
  expires_at: string | null;
  rejection_reason: string | null;
  next_allowed_at: string | null;
  user?: {
    id: number;
    full_name: string | null;
    email: string;
  };
  reviewer?: {
    id: number;
    full_name: string | null;
    email: string;
  };
}

export const OrganizationPage: React.FC = () => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'employees' | 'invitations' | 'password-resets'>('employees');
  const [employees, setEmployees] = useState<User[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [passwordResetRequests, setPasswordResetRequests] = useState<PasswordResetRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [productivitySort, setProductivitySort] = useState<ProductivitySortOption>('default');
  const [inviteEmail, setInviteEmail] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [showApproveDialog, setShowApproveDialog] = useState(false);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [resetHistoryTab, setResetHistoryTab] = useState<'pending' | 'all'>('pending');
  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const params: any = {
        page: currentPage,
        limit: 10,
      };
      if (searchTerm) params.search = searchTerm;
      if (statusFilter !== 'all') params.status_filter = statusFilter;
      
      const response = await organizationService.getEmployees(params);
      setEmployees(response.items);
      setTotalPages(response.total_pages);
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter, currentPage]);

  const fetchInvitations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await organizationService.getInvitations();
      setInvitations(response.invitations);
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPasswordResetRequests = useCallback(async () => {
    try {
      setLoading(true);
      const endpoint = resetHistoryTab === 'pending' 
        ? '/password-reset/admin/requests' 
        : '/password-reset/admin/requests/all';
      const response = await axios.get(endpoint);
      setPasswordResetRequests(response.data.items);
      setTotalPages(response.data.total_pages || 1);
    } catch (error) {
      console.error('Failed to fetch password reset requests:', error);
    } finally {
      setLoading(false);
    }
  }, [resetHistoryTab]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (value: 'all' | 'active' | 'inactive') => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const handleProductivitySortChange = (value: ProductivitySortOption) => {
    setProductivitySort(value);
    setCurrentPage(1);
  };

  useEffect(() => {
    if (activeTab === 'employees') {
      fetchEmployees();
    } else if (activeTab === 'invitations') {
      fetchInvitations();
    } else if (activeTab === 'password-resets') {
      fetchPasswordResetRequests();
    }
  }, [activeTab, fetchEmployees, fetchInvitations, fetchPasswordResetRequests]);

  useEffect(() => {
    if (activeTab === 'password-resets') {
      fetchPasswordResetRequests();
    }
  }, [resetHistoryTab, activeTab, fetchPasswordResetRequests]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;

    try {
      setInviting(true);
      await organizationService.inviteEmployee(inviteEmail);
      setInviteEmail('');
      setShowInviteModal(false);
      // Refresh invitations if on that tab
      if (activeTab === 'invitations') {
        fetchInvitations();
      }
    } catch (error) {
      console.error('Failed to invite employee:', error);
      alert('Failed to send invitation. Please try again.');
    } finally {
      setInviting(false);
    }
  };

  const handleToggleStatus = async (employeeId: number) => {
    try {
      await organizationService.toggleEmployeeStatus(employeeId);
      fetchEmployees();
    } catch (error) {
      console.error('Failed to toggle employee status:', error);
      alert('Failed to update employee status. Please try again.');
    }
  };

  const handleRemoveEmployee = async (employeeId: number, employeeName: string) => {
    if (!confirm(`Are you sure you want to remove ${employeeName} from the organization?`)) {
      return;
    }

    try {
      await organizationService.removeEmployee(employeeId);
      fetchEmployees();
    } catch (error) {
      console.error('Failed to remove employee:', error);
      alert('Failed to remove employee. Please try again.');
    }
  };

  const handleResendInvitation = async (invitationId: number) => {
    try {
      await organizationService.resendInvitation(invitationId);
      alert('Invitation resent successfully!');
      fetchInvitations();
    } catch (error) {
      console.error('Failed to resend invitation:', error);
      alert('Failed to resend invitation. Please try again.');
    }
  };

  const handleDeleteInvitation = async (invitationId: number) => {
    try {
      await organizationService.deleteInvitation(invitationId);
      alert('Invitation deleted successfully!');
      fetchInvitations();
    } catch (error) {
      console.error('Failed to delete invitation:', error);
      alert('Failed to delete invitation. Please try again.');
    }
  };

  const handleApproveRequest = async (requestId: number) => {
    setSelectedRequestId(requestId);
    setShowApproveDialog(true);
  };

  const handleConfirmApprove = async () => {
    if (!selectedRequestId) return;
    
    setIsProcessing(true);
    try {
      await axios.post(`/password-reset/admin/${selectedRequestId}/approve`, {});
      setShowApproveDialog(false);
      setSelectedRequestId(null);
      fetchPasswordResetRequests();
    } catch (error) {
      console.error('Failed to approve request:', error);
      alert('Failed to approve request. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRejectRequest = async (requestId: number) => {
    setSelectedRequestId(requestId);
    setShowRejectDialog(true);
    setRejectReason('');
  };

  const handleConfirmReject = async () => {
    if (!selectedRequestId) return;
    
    setIsProcessing(true);
    try {
      await axios.post(`/password-reset/admin/${selectedRequestId}/reject`, { reason: rejectReason });
      setShowRejectDialog(false);
      setSelectedRequestId(null);
      setRejectReason('');
      fetchPasswordResetRequests();
    } catch (error) {
      console.error('Failed to reject request:', error);
      alert('Failed to reject request. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Sort employees by productivity score
  const sortedEmployees = useMemo(() => {
    let result = [...employees];
    
    if (productivitySort !== 'default') {
      result.sort((a, b) => {
        const aHasScore = a.productivity_score !== null && a.productivity_score !== undefined;
        const bHasScore = b.productivity_score !== null && b.productivity_score !== undefined;
        
        // Put members without scores at the end
        if (!aHasScore && !bHasScore) return 0;
        if (!aHasScore) return 1;
        if (!bHasScore) return -1;
        
        if (productivitySort === 'highest') {
          return (b.productivity_score || 0) - (a.productivity_score || 0);
        } else {
          return (a.productivity_score || 0) - (b.productivity_score || 0);
        }
      });
    }
    
    return result;
  }, [employees, productivitySort]);

  // Only admins can access this page
  if (user?.role !== 'ADMIN') {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-600 dark:text-dark-muted">Access denied. Admin only.</p>
      </div>
    );
  }

  return (
    <div className="min-h-0">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organization</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage your team members</p>
        </div>
        <button
          onClick={() => setShowInviteModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={20} />
          <span>Invite Member</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-4 mb-6 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveTab('employees')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'employees'
              ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Employees ({employees.length})
        </button>
        <button
          onClick={() => setActiveTab('invitations')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'invitations'
              ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Pending Invitations ({invitations.length})
        </button>
        <button
          onClick={() => setActiveTab('password-resets')}
          className={`px-4 py-2 font-medium transition-colors ${
            activeTab === 'password-resets'
              ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Password Reset Requests ({passwordResetRequests.length})
        </button>
      </div>

      {/* Search and Filter */}
      {activeTab === 'employees' && (
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" size={20} />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value as 'all' | 'active' | 'inactive')}
            className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select
            value={productivitySort}
            onChange={(e) => handleProductivitySortChange(e.target.value as ProductivitySortOption)}
            className="px-4 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="default">Productivity</option>
            <option value="highest">Highest → Lowest</option>
            <option value="lowest">Lowest → Highest</option>
          </select>
        </div>
      )}

      {/* Employees Table */}
      {activeTab === 'employees' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="animate-spin text-gray-400 dark:text-gray-500" size={32} />
            </div>
          ) : employees.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
              <UserIcon size={48} className="mb-4" />
              <p>No employees found</p>
              <p className="text-sm">Invite team members to get started</p>
            </div>
          ) : (
            <div>
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Role
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Productivity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {sortedEmployees.map((employee) => (
                  <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full flex items-center justify-center mr-3">
                          <UserIcon size={16} className="text-gray-500 dark:text-gray-400" />
                        </div>
                        <span className="text-gray-900 dark:text-white font-medium">{employee.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                      {employee.email}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-1 text-xs font-medium rounded-full bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-300">
                        {employee.role}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          employee.is_active
                            ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300'
                            : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-300'
                        }`}
                      >
                        {employee.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-600 dark:text-gray-300">
                      {employee.productivity_score !== null && employee.productivity_score !== undefined
                        ? `${employee.productivity_score.toFixed(1)}%`
                        : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {new Date(employee.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        {employee.role !== 'ADMIN' && (
                          <>
                            <button
                              onClick={() => handleToggleStatus(employee.id)}
                              className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                              title={employee.is_active ? 'Disable' : 'Enable'}
                            >
                              {employee.is_active ? <UserX size={18} /> : <UserCheck size={18} />}
                            </button>
                            <button
                              onClick={() => handleRemoveEmployee(employee.id, employee.full_name)}
                              className="p-2 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                              title="Remove"
                            >
                              <Trash2 size={18} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            {/* Pagination */}
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
            </div>
          )}
        </div>
      )}

      {/* Invitations Table */}
      {activeTab === 'invitations' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow-sm">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="animate-spin text-gray-400 dark:text-gray-500" size={32} />
            </div>
          ) : invitations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
              <Mail size={48} className="mb-4" />
              <p>No pending invitations</p>
              <p className="text-sm">Invite team members to get started</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Sent
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Expires
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {invitations.map((invitation) => (
                  <tr key={invitation.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-gray-900 dark:text-white">
                      {invitation.email}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {new Date(invitation.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {new Date(invitation.expires_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <button
                        onClick={() => handleResendInvitation(invitation.id)}
                        className="p-2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        title="Resend"
                      >
                        <RefreshCw size={18} />
                      </button>
                      <button
                        onClick={() => handleDeleteInvitation(invitation.id)}
                        className="p-2 text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Password Reset Requests Table */}
      {activeTab === 'password-resets' && (
        <div className="bg-white dark:bg-gray-800 rounded-lg overflow-hidden shadow-sm">
          {/* History Tabs */}
          <div className="border-b border-gray-200 dark:border-gray-700 px-6 pt-4">
            <div className="flex gap-4">
              <button
                onClick={() => setResetHistoryTab('pending')}
                className={`px-4 py-2 font-medium transition-colors ${
                  resetHistoryTab === 'pending'
                    ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                Pending
              </button>
              <button
                onClick={() => setResetHistoryTab('all')}
                className={`px-4 py-2 font-medium transition-colors ${
                  resetHistoryTab === 'all'
                    ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400'
                    : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                All Requests
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-64">
              <RefreshCw className="animate-spin text-gray-400 dark:text-gray-500" size={32} />
            </div>
          ) : passwordResetRequests.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400 dark:text-gray-500">
              <Lock size={48} className="mb-4" />
              <p>No password reset requests</p>
              <p className="text-sm">Requests will appear here when employees request password resets</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Employee
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Requested
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Reviewed By
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Reviewed At
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Reason
                  </th>
                  {resetHistoryTab === 'pending' && (
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {passwordResetRequests.map((request) => (
                  <tr key={request.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-gray-900 dark:text-white font-medium">
                          {request.user?.full_name || request.user?.email || `User #${request.user_id}`}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400 text-sm">
                          {request.user?.email || 'N/A'}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {new Date(request.requested_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          request.status === 'PENDING'
                            ? 'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300'
                            : request.status === 'APPROVED'
                            ? 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300'
                            : request.status === 'REJECTED'
                            ? 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300'
                            : request.status === 'USED'
                            ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300'
                            : 'bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-300'
                        }`}
                      >
                        {request.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {request.reviewer?.full_name || request.reviewer?.email || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm">
                      {request.reviewed_at ? new Date(request.reviewed_at).toLocaleString() : '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-gray-500 dark:text-gray-400 text-sm max-w-xs">
                      {request.status === 'REJECTED' 
                        ? (request.rejection_reason || 'No reason provided')
                        : '—'
                      }
                    </td>
                    {resetHistoryTab === 'pending' && (
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {request.status === 'PENDING' && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApproveRequest(request.id)}
                              className="flex items-center gap-1 px-3 py-1 text-sm text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 hover:bg-green-50 dark:hover:bg-green-900 rounded-lg transition-colors"
                            >
                              <Check size={16} />
                              Approve
                            </button>
                            <button
                              onClick={() => handleRejectRequest(request.id)}
                              className="flex items-center gap-1 px-3 py-1 text-sm text-red-600 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-900 rounded-lg transition-colors"
                            >
                              <X size={16} />
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Invite Team Member</h2>
            <form onSubmit={handleInvite}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                  className="w-full px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="colleague@company.com"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setShowInviteModal(false);
                    setInviteEmail('');
                  }}
                  className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {inviting ? 'Sending...' : 'Send Invitation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approve Dialog */}
      {showApproveDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Approve Password Reset?</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-6">
              The employee will be allowed to create a new password.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowApproveDialog(false);
                  setSelectedRequestId(null);
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmApprove}
                disabled={isProcessing}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? 'Approving...' : 'Approve'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject Dialog */}
      {showRejectDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-md shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-4">Reject Password Reset?</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-4">
              The employee's password reset request will be rejected.
            </p>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Reason (optional)
              </label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                placeholder="Enter reason for rejection..."
              />
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => {
                  setShowRejectDialog(false);
                  setSelectedRequestId(null);
                  setRejectReason('');
                }}
                className="px-4 py-2 text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                disabled={isProcessing}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isProcessing ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
