/**
 * Application Routes Configuration
 */
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';
import { ProtectedLayout } from '../components/layout/ProtectedLayout';
import { lazy, Suspense } from 'react';

// Pages
import { LoginPage } from '../pages/Login';
import { CompleteSetupPage } from '../pages/Auth/CompleteSetup';
import { DashboardPage } from '../pages/Dashboard';
import { OrganizationPage } from '../pages/Organization';
import { OrganizationDashboardPage } from '../pages/OrganizationDashboard';
import { OrganizationReportsPage } from '../pages/OrganizationReports';
import { EmployeeProfilePage } from '../pages/EmployeeProfile';
import { ProfilePage } from '../pages/Profile';
import { SettingsPage } from '../pages/Settings';
import { NotFoundPage } from '../pages/NotFound';
import { SuperAdminDashboardPage } from '../pages/SuperAdmin/Dashboard';
import { SuperAdminOrganizationsPage } from '../pages/SuperAdmin/Organizations';
import { SuperAdminOrganizationDetailsPage } from '../pages/SuperAdmin/OrganizationDetails';
import { SuperAdminAdminManagementPage } from '../pages/SuperAdmin/AdminManagement';
import { SuperAdminAnalyticsPage } from '../pages/SuperAdmin/Analytics';
import { SuperAdminAuditLogsPage } from '../pages/SuperAdmin/AuditLogs';
import { SuperAdminOrganizationRequestsPage } from '../pages/SuperAdmin/OrganizationRequests';

// Lazy load Analytics, Reports, and AI pages to reduce bundle size
const AnalyticsPage = lazy(() => import('../pages/Analytics').then(m => ({ default: m.AnalyticsPage })));
const ReportsPage = lazy(() => import('../pages/Reports').then(m => ({ default: m.ReportsPage })));
const AIPage = lazy(() => import('../pages/AI').then(m => ({ default: m.AIPage })));

const AnalyticsPageWrapper = () => (
  <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading Analytics...</div>}>
    <AnalyticsPage />
  </Suspense>
);

const ReportsPageWrapper = () => (
  <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading Reports...</div>}>
    <ReportsPage />
  </Suspense>
);

const AIPageWrapper = () => (
  <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading AI Coach...</div>}>
    <AIPage />
  </Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/login',
    element: (
      <PublicRoute>
        <LoginPage />
      </PublicRoute>
    ),
  },
  {
    path: '/setup',
    element: <CompleteSetupPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <ProtectedLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute requiereRoles={['EMPLOYEE', 'ADMIN']}>
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'analytics',
        element: (
          <ProtectedRoute requiereRoles={['EMPLOYEE', 'ADMIN']}>
            <AnalyticsPageWrapper />
          </ProtectedRoute>
        ),
      },
      {
        path: 'reports',
        element: (
          <ProtectedRoute requiereRoles={['EMPLOYEE', 'ADMIN']}>
            <ReportsPageWrapper />
          </ProtectedRoute>
        ),
      },
      {
        path: 'ai',
        element: (
          <ProtectedRoute requiereRoles={['EMPLOYEE', 'ADMIN']}>
            <AIPageWrapper />
          </ProtectedRoute>
        ),
      },
      {
        path: 'organization',
        element: (
          <ProtectedRoute requiereRoles={['ADMIN']}>
            <OrganizationPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'organization-dashboard',
        element: (
          <ProtectedRoute requiereRoles={['ADMIN']}>
            <OrganizationDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'organization-reports',
        element: (
          <ProtectedRoute requiereRoles={['ADMIN']}>
            <OrganizationReportsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'employee-profile/:employeeId',
        element: (
          <ProtectedRoute requiereRoles={['ADMIN']}>
            <EmployeeProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'profile',
        element: <ProfilePage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: 'super-admin/dashboard',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminDashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/organizations',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminOrganizationsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/organizations/:orgId',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminOrganizationDetailsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/organization-requests',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminOrganizationRequestsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/admins',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminAdminManagementPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/analytics',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminAnalyticsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'super-admin/audit-logs',
        element: (
          <ProtectedRoute requiereRoles={['SUPER_ADMIN']}>
            <SuperAdminAuditLogsPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
]);
