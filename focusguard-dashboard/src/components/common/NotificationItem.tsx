/**
 * NotificationItem Component
 * Displays a single notification with icon, title, message, and time
 */
import React from 'react';
import { Lock, CheckCircle, XCircle, Mail, UserCheck, AlertTriangle, TrendingUp } from 'lucide-react';
import type { Notification } from '../../services/notifications';

interface NotificationItemProps {
  notification: Notification;
  onClick?: () => void;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'PASSWORD_RESET_REQUEST':
      return <Lock className="text-blue-600 dark:text-blue-400" size={18} />;
    case 'PASSWORD_RESET_APPROVED':
      return <CheckCircle className="text-green-600 dark:text-green-400" size={18} />;
    case 'PASSWORD_RESET_REJECTED':
      return <XCircle className="text-red-600 dark:text-red-400" size={18} />;
    case 'ORGANIZATION_INVITATION':
      return <Mail className="text-purple-600 dark:text-purple-400" size={18} />;
    case 'INVITATION_ACCEPTED':
      return <UserCheck className="text-green-600 dark:text-green-400" size={18} />;
    case 'PRODUCTIVITY_INSIGHT':
      return <TrendingUp className="text-indigo-600 dark:text-indigo-400" size={18} />;
    default:
      return <AlertTriangle className="text-gray-600 dark:text-gray-400" size={18} />;
  }
};

const formatTimeAgo = (dateString: string): string => {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} minutes ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} hours ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)} days ago`;
  
  return date.toLocaleDateString();
};

export const NotificationItem: React.FC<NotificationItemProps> = ({ notification, onClick }) => {
  return (
    <div
      onClick={onClick}
      className={`p-4 border-b border-gray-100 dark:border-gray-700 cursor-pointer transition-colors hover:bg-gray-50 dark:hover:bg-gray-700/50 ${
        !notification.is_read ? 'bg-blue-50 dark:bg-blue-900/20' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5">
          {getNotificationIcon(notification.type)}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <h4 className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {notification.title}
            </h4>
            {!notification.is_read && (
              <div className="flex-shrink-0 w-2 h-2 bg-blue-600 dark:bg-blue-400 rounded-full mt-1.5" />
            )}
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1 line-clamp-2">
            {notification.message}
          </p>
          <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
            {formatTimeAgo(notification.created_at)}
          </p>
        </div>
      </div>
    </div>
  );
};
