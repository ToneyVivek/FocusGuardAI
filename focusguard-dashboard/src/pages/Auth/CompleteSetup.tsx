/**
 * Complete Setup Page
 * For invited users (Admin and Employee) to complete their account setup
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Loader2, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { authService } from '../../services/auth';

// Zod schema for setup form validation
const setupSchema = z.object({
  full_name: z
    .string()
    .min(2, 'Full name must be at least 2 characters')
    .max(100, 'Full name must not exceed 100 characters'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters'),
  confirm_password: z
    .string()
    .min(1, 'Please confirm your password'),
}).refine((data) => data.password === data.confirm_password, {
  message: "Passwords don't match",
  path: ["confirm_password"],
});

type SetupFormData = z.infer<typeof setupSchema>;

interface InvitationValidation {
  valid: boolean;
  email: string;
  role: string;
  organization_name: string;
  expires_at: string;
}

export const CompleteSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingSetup, setIsSubmittingSetup] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invitation, setInvitation] = useState<InvitationValidation | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SetupFormData>({
    resolver: zodResolver(setupSchema),
    defaultValues: {
      full_name: '',
      password: '',
      confirm_password: '',
    },
  });

  useEffect(() => {
    // Extract token from URL
    const urlParams = new URLSearchParams(window.location.search);
    const tokenParam = urlParams.get('token');
    
    if (!tokenParam) {
      setError('Invalid invitation link. Missing token.');
      setIsLoading(false);
      return;
    }

    setToken(tokenParam);
    validateInvitation(tokenParam);
  }, []);

  const validateInvitation = async (token: string) => {
    try {
      const response = await authService.validateInvitation(token);
      setInvitation(response);
      setError(null);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to validate invitation.';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = async (data: SetupFormData) => {
    if (!token) {
      setError('Invalid invitation link. Missing token.');
      return;
    }

    setIsSubmittingSetup(true);
    setError(null);

    try {
      await authService.completeSetup(token, data.full_name, data.password);
      setSuccess(true);
      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 3000);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Setup failed. Please try again.';
      setError(errorMessage);
    } finally {
      setIsSubmittingSetup(false);
    }
  };

  const getRoleDisplay = (role: string) => {
    return role === 'ADMIN' ? 'Administrator' : 'Employee';
  };

  const getErrorDisplay = () => {
    if (!error) return null;

    if (error.includes('expired')) {
      return {
        icon: <AlertCircle size={24} />,
        title: 'Invitation Expired',
        message: 'Your invitation has expired. Please contact your administrator for a new invitation.',
      };
    }
    if (error.includes('already been used')) {
      return {
        icon: <CheckCircle size={24} />,
        title: 'Invitation Already Used',
        message: 'This invitation has already been used. If you already have an account, please sign in.',
      };
    }
    if (error.includes('Invalid invitation')) {
      return {
        icon: <XCircle size={24} />,
        title: 'Invalid Invitation',
        message: 'This invitation link is invalid. Please contact your administrator.',
      };
    }
    return {
      icon: <XCircle size={24} />,
      title: 'Error',
      message: error,
    };
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <div className="flex items-center justify-center">
            <Loader2 size={32} className="animate-spin text-blue-600" />
          </div>
          <p className="text-center text-gray-600 mt-4">Validating invitation...</p>
        </div>
      </div>
    );
  }

  if (error && !invitation) {
    const errorDisplay = getErrorDisplay();
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <div className="flex items-center justify-center mb-4">
            <div className="text-red-500">{errorDisplay?.icon}</div>
          </div>
          <h2 className="text-xl font-semibold text-gray-900 text-center mb-2">
            {errorDisplay?.title}
          </h2>
          <p className="text-gray-600 text-center mb-6">{errorDisplay?.message}</p>
          <button
            onClick={() => navigate('/login')}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
          <div className="flex items-center justify-center mb-4">
            <CheckCircle size={48} className="text-green-500" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 text-center mb-2">
            Setup Completed Successfully
          </h2>
          <p className="text-gray-600 text-center mb-6">
            Your account has been created. You can now sign in.
          </p>
          <button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">FocusGuard</h1>
          <p className="text-gray-600">Complete Your Setup</p>
        </div>

        {/* Invitation Info */}
        {invitation && (
          <div className="bg-blue-50 border border-blue-200 rounded-md p-4 mb-6">
            <p className="text-sm text-blue-600 mb-1">You're invited to join:</p>
            <p className="font-semibold text-gray-900 mb-2">{invitation.organization_name}</p>
            <div className="space-y-1 text-sm">
              <p className="text-gray-600">
                <span className="font-medium">Email:</span> {invitation.email}
              </p>
              <p className="text-gray-600">
                <span className="font-medium">Account Type:</span> {getRoleDisplay(invitation.role)}
              </p>
            </div>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        {/* Setup Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {/* Full Name Field */}
          <div>
            <label htmlFor="full_name" className="block text-sm font-medium text-gray-700 mb-2">
              Full Name
            </label>
            <input
              id="full_name"
              type="text"
              autoComplete="name"
              disabled={isSubmitting}
              {...register('full_name')}
              className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                errors.full_name ? 'border-red-300' : 'border-gray-300'
              } disabled:bg-gray-100 disabled:cursor-not-allowed`}
              placeholder="John Doe"
            />
            {errors.full_name && (
              <p className="mt-1 text-sm text-red-600">{errors.full_name.message}</p>
            )}
          </div>

          {/* Password Field */}
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={isSubmitting}
                {...register('password')}
                className={`w-full px-3 py-2 pr-10 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                  errors.password ? 'border-red-300' : 'border-gray-300'
                } disabled:bg-gray-100 disabled:cursor-not-allowed`}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                disabled={isSubmitting}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm Password Field */}
          <div>
            <label htmlFor="confirm_password" className="block text-sm font-medium text-gray-700 mb-2">
              Confirm Password
            </label>
            <div className="relative">
              <input
                id="confirm_password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                disabled={isSubmitting}
                {...register('confirm_password')}
                className={`w-full px-3 py-2 pr-10 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                  errors.confirm_password ? 'border-red-300' : 'border-gray-300'
                } disabled:bg-gray-100 disabled:cursor-not-allowed`}
                placeholder="••••••••"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                disabled={isSubmitting}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 disabled:cursor-not-allowed"
                tabIndex={-1}
              >
                {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
              </button>
            </div>
            {errors.confirm_password && (
              <p className="mt-1 text-sm text-red-600">{errors.confirm_password.message}</p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmittingSetup || isSubmitting}
            className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmittingSetup ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>Completing setup...</span>
              </>
            ) : (
              <span>Complete Setup</span>
            )}
          </button>
        </form>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-sm text-gray-600">
            Already have an account?{' '}
            <button
              onClick={() => navigate('/login')}
              className="text-blue-600 hover:text-blue-700 font-medium"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
