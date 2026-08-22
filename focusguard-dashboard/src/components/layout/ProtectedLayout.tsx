/**
 * Protected Layout Component
 * Wraps protected pages with Sidebar and Navbar
 */
import React from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Navbar } from './Navbar';

export const ProtectedLayout: React.FC = () => {
  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-dark-bg">
      {/* Sidebar - Fixed position */}
      <Sidebar />
      
      {/* Main Content Area - With left margin for fixed sidebar */}
      <div className="flex-1 flex flex-col ml-64">
        {/* Navbar */}
        <Navbar />
        
        {/* Page Content - Scrollable */}
        <main className="flex-1 p-6 overflow-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
