/**
 * Profile Page
 * Displays user profile information
 */
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { User, Mail, Building2, Calendar, Shield, LogOut, Loader2, Lock } from 'lucide-react';
import axios from '../../api/axios';

type PasswordResetStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'USED' | 'EXPIRED';

export const ProfilePage: React.FC = () => {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [resetStatus, setResetStatus] = useState<PasswordResetStatus>('NONE');
  const [resetRequestId, setResetRequestId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const [reviewedAt, setReviewedAt] = useState<string | null>(null);
  const [reviewedBy, setReviewedBy] = useState<number | null>(null);
  const [nextAllowedAt, setNextAllowedAt] = useState<string | null>(null);
  const [isLoadingReset, setIsLoadingReset] = useState(false);
  const [resetMessage, setResetMessage] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      window.location.href = '/login';
    } catch (error) {
      console.error('Logout failed:', error);
      window.location.href = '/login';
    } finally {
      setIsLoggingOut(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getRoleLabel = (role: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'Super Admin';
      case 'ADMIN':
        return 'Admin';
      case 'EMPLOYEE':
        return 'Employee';
      default:
        return role;
    }
  };

  const getInitials = (fullName: string) => {
    return fullName
      .split(' ')
      .map(name => name[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  // Fetch password reset status on mount
  useEffect(() => {
    const fetchResetStatus = async () => {
      try {
        const response = await axios.get('/password-reset/my-request');
        setResetStatus(response.data.status as PasswordResetStatus);
        setResetRequestId(response.data.id);
        setRejectionReason(response.data.rejection_reason || null);
        setReviewedAt(response.data.reviewed_at || null);
        setReviewedBy(response.data.reviewed_by || null);
        setNextAllowedAt(response.data.next_allowed_at || null);
      } catch (error) {
        // No request exists
        setResetStatus('NONE');
        setRejectionReason(null);
        setReviewedAt(null);
        setReviewedBy(null);
        setNextAllowedAt(null);
      }
    };

    if (user?.role === 'EMPLOYEE' || user?.role === 'ADMIN') {
      fetchResetStatus();
    }
  }, [user]);

  const handleRequestReset = async () => {
    setIsLoadingReset(true);
    setResetMessage('');
    try {
      await axios.post('/password-reset/request', {});
      setResetStatus('PENDING');
      setResetMessage('Password reset request sent to your administrator.');
      setShowResetDialog(false);
      setRejectionReason(null);
      setReviewedAt(null);
      setNextAllowedAt(null);
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Failed to request password reset';
      setResetMessage(typeof errorMessage === 'string' ? errorMessage : 'Failed to request password reset');
    } finally {
      setIsLoadingReset(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }
    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters');
      return;
    }

    setIsChangingPassword(true);
    setPasswordError('');
    try {
      await axios.post(`/password-reset/change-password?request_id=${resetRequestId}`, {
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setResetStatus('USED');
      setResetMessage('Password changed successfully. Please log in with your new password.');
      setShowPasswordForm(false);
      setNewPassword('');
      setConfirmPassword('');
      // Logout after password change
      setTimeout(() => {
        handleLogout();
      }, 2000);
    } catch (error: any) {
      const errorMessage = error.response?.data?.detail || 'Failed to change password';
      setPasswordError(typeof errorMessage === 'string' ? errorMessage : 'Failed to change password');
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="animate-spin" size={48} />
      </div>
    );
  }

  return (
    <div className="min-h-0">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Profile</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage your account information</p>
      </div>

      {/* Profile Header */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          {/* Avatar */}
          <div className="w-24 h-24 bg-blue-600 rounded-full flex items-center justify-center text-white text-3xl font-bold flex-shrink-0">
            {getInitials(user.full_name)}
          </div>

          {/* User Info */}
          <div className="flex-1 text-center md:text-left">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{user.full_name}</h2>
            <p className="text-gray-600 dark:text-gray-400 mb-3">{user.email}</p>
            <div className="flex flex-wrap gap-2 justify-center md:justify-start">
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded-full text-sm font-medium">
                <Shield size={14} />
                {getRoleLabel(user.role)}
              </span>
              {user.is_active ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded-full text-sm font-medium">
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 rounded-full text-sm font-medium">
                  Inactive
                </span>
              )}
            </div>
          </div>

          {/* Logout Button */}
          <div className="flex-shrink-0">
            <button
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoggingOut ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  <span>Logging out...</span>
                </>
              ) : (
                <>
                  <LogOut size={18} />
                  <span>Logout</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Information */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Personal Information</h3>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Full Name</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <User size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{user.full_name}</span>
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Email</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <Mail size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{user.email}</span>
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Role</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <Shield size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{getRoleLabel(user.role)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Account Information */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Account Information</h3>
          <div className="space-y-4">
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Account Status</label>
              <div className="flex items-center gap-2">
                {user.is_active ? (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded-full text-sm font-medium">
                    Active
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300 rounded-full text-sm font-medium">
                    Inactive
                  </span>
                )}
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Organization</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <Building2 size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{user.organization?.name || 'Not assigned'}</span>
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Account Created</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <Calendar size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{formatDate(user.created_at)}</span>
              </div>
            </div>
            <div>
              <label className="text-sm text-gray-500 dark:text-gray-400 block mb-1">Last Updated</label>
              <div className="flex items-center gap-2 text-gray-900 dark:text-white">
                <Calendar size={18} className="text-gray-400 dark:text-gray-500" />
                <span>{formatDate(user.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Security Section */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mt-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Security</h3>
        
        <div className="flex items-center gap-2 mb-4">
          <Lock size={18} className="text-gray-600 dark:text-gray-400" />
          <span className="font-medium text-gray-900 dark:text-white">Password</span>
        </div>
        
        {user.role === 'EMPLOYEE' || user.role === 'ADMIN' ? (
          <div className="space-y-4">
            {resetMessage && (
              <div className={`p-3 rounded-lg mb-4 ${
                resetMessage.includes('successfully') || resetMessage.includes('sent')
                  ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300'
                  : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300'
              }`}>
                <p className="text-sm">{resetMessage}</p>
              </div>
            )}

            {resetStatus === 'NONE' || resetStatus === 'USED' || resetStatus === 'EXPIRED' ? (
              <button
                onClick={() => setShowResetDialog(true)}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
              >
                Request Password Reset
              </button>
            ) : resetStatus === 'REJECTED' ? (
              <div className="space-y-4">
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
                  <p className="text-red-800 dark:text-red-300 text-sm font-medium mb-3">
                    Password reset request was rejected.
                  </p>
                  {reviewedAt && (
                    <p className="text-red-700 dark:text-red-400 text-sm mb-2">
                      <span className="font-medium">Rejected on:</span> {new Date(reviewedAt).toLocaleString()}
                    </p>
                  )}
                  {reviewedBy && (
                    <p className="text-red-700 dark:text-red-400 text-sm mb-2">
                      <span className="font-medium">Rejected by:</span> Admin #{reviewedBy}
                    </p>
                  )}
                  {rejectionReason && (
                    <p className="text-red-700 dark:text-red-400 text-sm mb-3">
                      <span className="font-medium">Reason:</span> {rejectionReason}
                    </p>
                  )}
                  {nextAllowedAt && (
                    <p className="text-red-700 dark:text-red-400 text-sm">
                      <span className="font-medium">Next request available:</span> {new Date(nextAllowedAt).toLocaleString()}
                    </p>
                  )}
                </div>
                {nextAllowedAt && new Date(nextAllowedAt) > new Date() ? (
                  <>
                    <p className="text-gray-600 dark:text-gray-400 text-sm">
                      You can request another password reset after the cooldown period.
                    </p>
                    <button
                      disabled
                      className="px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 rounded-lg cursor-not-allowed"
                    >
                      Request Password Reset (Cooldown Active)
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-gray-600 dark:text-gray-400 text-sm">
                      You may submit a new request if you still need to change your password.
                    </p>
                    <button
                      onClick={() => setShowResetDialog(true)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                    >
                      Request Password Reset Again
                    </button>
                  </>
                )}
              </div>
            ) : resetStatus === 'PENDING' ? (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                <p className="text-yellow-800 dark:text-yellow-300 text-sm">
                  Password reset request is awaiting administrator approval.
                </p>
                <button
                  disabled
                  className="mt-2 px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-500 dark:text-gray-400 rounded-lg cursor-not-allowed"
                >
                  Request Pending
                </button>
              </div>
            ) : resetStatus === 'APPROVED' ? (
              <div className="space-y-4">
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                  <p className="text-green-800 dark:text-green-300 text-sm font-medium mb-3">
                    Your password reset request has been approved.
                  </p>
                  {reviewedAt && (
                    <p className="text-green-700 dark:text-green-400 text-sm mb-2">
                      <span className="font-medium">Approved on:</span> {new Date(reviewedAt).toLocaleString()}
                    </p>
                  )}
                  {reviewedBy && (
                    <p className="text-green-700 dark:text-green-400 text-sm mb-2">
                      <span className="font-medium">Approved by:</span> Admin #{reviewedBy}
                    </p>
                  )}
                </div>
                {!showPasswordForm ? (
                  <button
                    onClick={() => setShowPasswordForm(true)}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                  >
                    Set New Password
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-gray-600 dark:text-gray-400 block mb-1">New Password</label>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="Enter new password"
                      />
                    </div>
                    <div>
                      <label className="text-sm text-gray-600 dark:text-gray-400 block mb-1">Confirm New Password</label>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                        placeholder="Confirm new password"
                      />
                    </div>
                    {passwordError && (
                      <p className="text-red-600 dark:text-red-400 text-sm">{passwordError}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        onClick={handleChangePassword}
                        disabled={isChangingPassword}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isChangingPassword ? (
                          <>
                            <Loader2 size={16} className="animate-spin inline mr-2" />
                            Changing...
                          </>
                        ) : (
                          'Change Password'
                        )}
                      </button>
                      <button
                        onClick={() => {
                          setShowPasswordForm(false);
                          setNewPassword('');
                          setConfirmPassword('');
                          setPasswordError('');
                        }}
                        className="px-4 py-2 bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <p className="text-blue-800 dark:text-blue-300 text-sm">
              Need to change your password? Submit a request to your organization administrator for approval.
            </p>
          </div>
        )}
      </div>

      {/* Confirmation Dialog */}
      {showResetDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">Request Password Reset?</h3>
            <p className="text-gray-600 dark:text-gray-400 mb-6">
              Your password reset request will be sent to your administrator for approval.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowResetDialog(false)}
                className="px-4 py-2 bg-gray-200 dark:bg-gray-600 hover:bg-gray-300 dark:hover:bg-gray-500 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleRequestReset}
                disabled={isLoadingReset}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isLoadingReset ? (
                  <>
                    <Loader2 size={16} className="animate-spin inline mr-2" />
                    Sending...
                  </>
                ) : (
                  'Send Request'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
