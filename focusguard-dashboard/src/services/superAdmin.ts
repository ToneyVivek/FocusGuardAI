/**
 * Super Admin Service
 * Handles Super Admin API calls for organization and platform management
 */
import axios from '../api/axios';
import type {
  SuperAdminOrganization,
  SuperAdminOrganizationsResponse,
  SuperAdminAnalytics,
  AuditLogResponse,
  CreateOrganizationRequest,
  InviteAdminResponse,
  User,
  OrganizationStatus,
  OrganizationRequest,
  OrganizationRequestResponse,
  OrganizationRequestStatus,
  TopOrganizationResponse,
} from '../types';

export const superAdminService = {
  /**
   * Get platform-wide analytics overview
   */
  getAnalytics: async (): Promise<SuperAdminAnalytics> => {
    const response = await axios.get<SuperAdminAnalytics>('/super-admin/analytics/overview');
    return response.data;
  },

  /**
   * Get all organizations with optional status filter and search
   */
  getOrganizations: async (params?: {
    page?: number;
    limit?: number;
    status_filter?: OrganizationStatus;
    search?: string;
  }): Promise<SuperAdminOrganizationsResponse> => {
    const response = await axios.get<SuperAdminOrganizationsResponse>('/super-admin/organizations', { params });
    return response.data;
  },

  /**
   * Get organization details by ID
   */
  getOrganization: async (orgId: number): Promise<SuperAdminOrganization> => {
    const response = await axios.get<SuperAdminOrganization>(`/super-admin/organizations/${orgId}`);
    return response.data;
  },

  /**
   * Create a new organization
   */
  createOrganization: async (data: CreateOrganizationRequest): Promise<SuperAdminOrganization> => {
    const response = await axios.post<SuperAdminOrganization>('/super-admin/organizations', data);
    return response.data;
  },

  /**
   * Update organization status
   */
  updateOrganizationStatus: async (
    orgId: number,
    newStatus: OrganizationStatus
  ): Promise<{ message: string; status: OrganizationStatus }> => {
    const response = await axios.patch<{ message: string; status: OrganizationStatus }>(
      `/super-admin/organizations/${orgId}/status`,
      null,
      { params: { new_status: newStatus } }
    );
    return response.data;
  },

  /**
   * Get admins for a specific organization
   */
  getOrganizationAdmins: async (orgId: number, params?: {
    page?: number;
    limit?: number;
  }): Promise<{ items: User[]; total: number; page: number; limit: number; total_pages: number }> => {
    const response = await axios.get<{ items: User[]; total: number; page: number; limit: number; total_pages: number }>(
      `/super-admin/organizations/${orgId}/admins`,
      { params }
    );
    return response.data;
  },

  /**
   * Get employees for a specific organization
   */
  getOrganizationEmployees: async (orgId: number, params?: {
    page?: number;
    limit?: number;
  }): Promise<{ items: User[]; total: number; page: number; limit: number; total_pages: number }> => {
    const response = await axios.get<{ items: User[]; total: number; page: number; limit: number; total_pages: number }>(
      `/super-admin/organizations/${orgId}/employees`,
      { params }
    );
    return response.data;
  },

  /**
   * Invite an admin to an organization
   */
  inviteAdmin: async (orgId: number, email: string): Promise<InviteAdminResponse> => {
    const response = await axios.post<InviteAdminResponse>(
      `/super-admin/organizations/${orgId}/admins`,
      null,
      { params: { email } }
    );
    return response.data;
  },

  /**
   * Promote an employee to admin
   */
  promoteEmployee: async (orgId: number, employeeId: number): Promise<{ message: string }> => {
    const response = await axios.post<{ message: string }>(
      `/super-admin/organizations/${orgId}/employees/${employeeId}/promote`
    );
    return response.data;
  },

  /**
   * Get audit logs
   */
  getAuditLogs: async (params?: {
    page?: number;
    limit?: number;
    org_id?: number;
    action_filter?: string;
  }): Promise<AuditLogResponse> => {
    const response = await axios.get<AuditLogResponse>('/super-admin/audit-logs', { params });
    return response.data;
  },

  /**
   * Get top organizations
   */
  getTopOrganizations: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<TopOrganizationResponse> => {
    const response = await axios.get<TopOrganizationResponse>(
      '/super-admin/analytics/top-organizations',
      { params }
    );
    return response.data;
  },

  /**
   * Reset admin password
   */
  resetAdminPassword: async (adminId: number, newPassword: string): Promise<{ message: string }> => {
    const response = await axios.post<{ message: string }>(
      `/super-admin/admins/${adminId}/reset-password`,
      { new_password: newPassword }
    );
    return response.data;
  },

  /**
   * Update admin status
   */
  updateAdminStatus: async (adminId: number, is_active: boolean): Promise<{ message: string }> => {
    const response = await axios.put<{ message: string }>(
      `/super-admin/admins/${adminId}/status`,
      { is_active }
    );
    return response.data;
  },

  /**
   * Transfer organization ownership
   */
  transferOwnership: async (orgId: number, newOwnerId: number): Promise<{ message: string }> => {
    const response = await axios.post<{ message: string }>(
      `/super-admin/organizations/${orgId}/transfer-ownership`,
      null,
      { params: { new_owner_admin_id: newOwnerId } }
    );
    return response.data;
  },

  /**
   * Resend admin invitation
   */
  resendAdminInvitation: async (adminId: number): Promise<InviteAdminResponse> => {
    const response = await axios.post<InviteAdminResponse>(
      `/super-admin/admins/${adminId}/resend-invite`
    );
    return response.data;
  },

  /**
   * Get organization requests
   */
  getOrganizationRequests: async (params?: {
    page?: number;
    limit?: number;
    status_filter?: OrganizationRequestStatus;
    search?: string;
  }): Promise<OrganizationRequestResponse> => {
    const response = await axios.get<OrganizationRequestResponse>('/organization-requests', { params });
    return response.data;
  },

  /**
   * Get organization request by ID
   */
  getOrganizationRequest: async (requestId: number): Promise<OrganizationRequest> => {
    const response = await axios.get<OrganizationRequest>(`/organization-requests/${requestId}`);
    return response.data;
  },

  /**
   * Approve organization request
   */
  approveOrganizationRequest: async (requestId: number): Promise<{ message: string; organization_id: number; invitation_sent: boolean }> => {
    const response = await axios.post<{ message: string; organization_id: number; invitation_sent: boolean }>(
      `/organization-requests/${requestId}/approve`
    );
    return response.data;
  },

  /**
   * Reject organization request
   */
  rejectOrganizationRequest: async (requestId: number, reason: string): Promise<{ message: string }> => {
    const response = await axios.post<{ message: string }>(
      `/organization-requests/${requestId}/reject`,
      { reason }
    );
    return response.data;
  },
};
