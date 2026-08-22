/**
 * Dashboard Service
 * Handles dashboard-specific API calls
 */
import axios from '../api/axios';
import type { 
  UserSummaryResponseV2, 
  OrganizationSummaryResponseV2,
  Timeline,
  ProductivityBreakdown,
  DomainBreakdown,
  CategoryBreakdown
} from '../types/dashboard';
import { DEFAULT_TIMELINE_LIMIT, DEFAULT_DOMAINS_LIMIT } from '../constants/api';

export const dashboardService = {
  /**
   * Get user summary for dashboard
   */
  getUserSummary: async (startDate?: string, endDate?: string): Promise<UserSummaryResponseV2> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<UserSummaryResponseV2>(
      `/analytics/v2/me/summary${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get today's analytics summary for Employee Dashboard
   */
  getTodaySummary: async (): Promise<UserSummaryResponseV2> => {
    const response = await axios.get<UserSummaryResponseV2>('/analytics/v2/me/today');
    return response.data;
  },

  /**
   * Get hourly analytics for the Hourly Productivity Trend chart
   */
  getHourlyAnalytics: async (targetDate?: string): Promise<any> => {
    const params = new URLSearchParams();
    if (targetDate) params.append('target_date', targetDate);

    const response = await axios.get(
      `/analytics/v2/me/hourly${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get organization summary for dashboard (ADMIN only)
   */
  getOrgSummary: async (startDate?: string, endDate?: string): Promise<OrganizationSummaryResponseV2> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<OrganizationSummaryResponseV2>(
      `/analytics/v2/org/summary${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get user productivity breakdown
   */
  getUserProductivity: async (startDate?: string, endDate?: string): Promise<ProductivityBreakdown> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<ProductivityBreakdown>(
      `/analytics/v2/me/productivity${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get user domain breakdown (top websites)
   */
  getUserDomains: async (limit: number = DEFAULT_DOMAINS_LIMIT, startDate?: string, endDate?: string): Promise<DomainBreakdown> => {
    const params = new URLSearchParams();
    params.append('limit', limit.toString());
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<DomainBreakdown>(
      `/analytics/v2/me/domains${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get user timeline (recent activity)
   */
  getUserTimeline: async (limit: number = DEFAULT_TIMELINE_LIMIT, startDate?: string, endDate?: string): Promise<Timeline> => {
    const params = new URLSearchParams();
    params.append('limit', limit.toString());
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<Timeline>(
      `/analytics/v2/me/timeline${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get user category breakdown
   */
  getUserCategories: async (startDate?: string, endDate?: string): Promise<CategoryBreakdown> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    const response = await axios.get<CategoryBreakdown>(
      `/analytics/v2/me/categories${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },

  /**
   * Get user-level daily trends for a date range
   */
  getUserTrends: async (
    startDate?: string,
    endDate?: string,
    includePrevious?: boolean
  ): Promise<{ 
    daily_data: Array<{ 
      date: string; 
      productive_time: number; 
      total_active_time: number; 
      productivity_score: number;
      focus_score: number;
      idle_time: number;
    }>;
    previous_week_data?: Record<number, {
      productivity_score: number;
      focus_score: number;
      idle_time: number;
    }>;
  }> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);
    if (includePrevious) params.append('include_previous', 'true');

    const response = await axios.get(
      `/analytics/v2/me/trends${params.toString() ? `?${params.toString()}` : ''}`
    );
    return response.data;
  },
};
