/**
 * Notification API Service
 * Handles all notification-related API calls
 */
import axios from '../api/axios';

export interface Notification {
  id: number;
  user_id: number;
  organization_id: number | null;
  type: string;
  title: string;
  message: string;
  reference_id: number | null;
  reference_type: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationListResponse {
  items: Notification[];
  total: number;
  unread_count: number;
}

export interface UnreadCountResponse {
  unread_count: number;
}

export const notificationsService = {
  /**
   * Get all notifications for the current user
   */
  async getNotifications(limit: number = 50): Promise<NotificationListResponse> {
    const response = await axios.get<NotificationListResponse>('/notifications', {
      params: { limit },
    });
    return response.data;
  },

  /**
   * Get unread notification count
   */
  async getUnreadCount(): Promise<UnreadCountResponse> {
    const response = await axios.get<UnreadCountResponse>('/notifications/unread-count');
    return response.data;
  },

  /**
   * Mark a specific notification as read
   */
  async markAsRead(notificationId: number): Promise<Notification> {
    const response = await axios.patch<Notification>(`/notifications/${notificationId}/read`);
    return response.data;
  },

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<{ marked_read: number }> {
    const response = await axios.patch<{ marked_read: number }>('/notifications/read-all');
    return response.data;
  },

  /**
   * Delete a specific notification
   */
  async deleteNotification(notificationId: number): Promise<{ message: string }> {
    const response = await axios.delete<{ message: string }>(`/notifications/${notificationId}`);
    return response.data;
  },
};
