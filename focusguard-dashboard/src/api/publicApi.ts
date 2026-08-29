/**
 * Public API client for FocusGuard
 * Used for endpoints that don't require authentication (e.g., organization requests)
 */
import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

/**
 * Create public axios instance (no authentication)
 */
const publicAxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

/**
 * Public API client for organization requests
 */
export const publicApi = {
  /**
   * Submit an organization request (public endpoint, no auth required)
   */
  submitOrganizationRequest: async (data: {
    organization_name: string;
    industry?: string;
    address?: string;
    timezone?: string;
    requester_full_name: string;
    requester_email: string;
  }) => {
    const response = await publicAxiosInstance.post('/organization-requests', data);
    return response.data;
  },
};

export default publicAxiosInstance;
