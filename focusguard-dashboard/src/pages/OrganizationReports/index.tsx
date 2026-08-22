/**
 * Organization Reports Page
 * Displays all members in the organization with their report summary
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { organizationService } from '../../services/organization';
import type { OrganizationMemberWithStats } from '../../types';
import { Pagination } from '../../components/common/Pagination';
import {
  Search,
  User as UserIcon,
  RefreshCw,
  TrendingUp,
  FileText,
  Target,
  ArrowUpDown
} from 'lucide-react';

interface MemberWithStats extends OrganizationMemberWithStats {
  total_reports?: number;
}

type SortOption = 'default' | 'productivity_asc' | 'productivity_desc' | 'focus_asc' | 'focus_desc';

export const OrganizationReportsPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<MemberWithStats[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<MemberWithStats[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');

  const fetchEmployees = useCallback(async () => {
    try {
      setLoading(true);
      const response = await organizationService.getOrganizationMembers({ 
        page: currentPage, 
        limit: 10,
        search: searchTerm || undefined,
        status_filter: statusFilter !== 'all' ? (statusFilter as 'active' | 'inactive') : undefined
      });
      
      // Defensive check for valid response structure
      if (!response || !Array.isArray(response.items)) {
        console.error('Invalid response structure:', response);
        setMembers([]);
        setFilteredMembers([]);
        setTotalPages(1);
        return;
      }
      
      setMembers(response.items);
      setFilteredMembers(response.items);
      setTotalPages(response.total_pages);
    } catch (error) {
      console.error('Failed to fetch organization members:', error);
      setMembers([]);
      setFilteredMembers([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [currentPage, searchTerm, statusFilter]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  // Apply sorting (client-side for productivity/focus score)
  const displayMembers = useMemo(() => {
    let result = [...members];

    // Sorting only - search and status filter are handled by backend
    if (sortBy !== 'default') {
      result.sort((a, b) => {
        const aHasScore = a.focus_score !== null && a.focus_score !== undefined;
        const bHasScore = b.focus_score !== null && b.focus_score !== undefined;
        
        // Put members without scores at the end
        if (!aHasScore && !bHasScore) return 0;
        if (!aHasScore) return 1;
        if (!bHasScore) return -1;

        switch (sortBy) {
          case 'productivity_asc':
            const aProd = a.productivity_score ?? 0;
            const bProd = b.productivity_score ?? 0;
            return aProd - bProd;
          case 'productivity_desc':
            const aProdDesc = a.productivity_score ?? 0;
            const bProdDesc = b.productivity_score ?? 0;
            return bProdDesc - aProdDesc;
          case 'focus_asc':
            return (a.focus_score ?? 0) - (b.focus_score ?? 0);
          case 'focus_desc':
            return (b.focus_score ?? 0) - (a.focus_score ?? 0);
          default:
            return 0;
        }
      });
    }

    return result;
  }, [members, sortBy]);

  useEffect(() => {
    setFilteredMembers(displayMembers);
  }, [displayMembers]);

  // Only admins can access this page
  if (user?.role !== 'ADMIN') {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-600 dark:text-gray-400">Access denied. Admin only.</p>
      </div>
    );
  }


  const handleViewProfile = (employeeId: number) => {
    window.location.href = `/employee-profile/${employeeId}`;
  };

  return (
    <div className="min-h-0">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organization Reports</h1>
            <p className="text-gray-600 dark:text-gray-400">View employee profiles and reports</p>
          </div>
          <button
            onClick={fetchEmployees}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 rounded-lg transition-colors"
          >
            <RefreshCw size={16} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" size={18} />
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => handleStatusFilterChange(e.target.value)}
            className="px-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          {/* Sort */}
          <div className="relative">
            <ArrowUpDown className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500" size={18} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full pl-10 pr-4 py-2 bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="default">Default</option>
              <option value="productivity_desc">Productivity ↓</option>
              <option value="productivity_asc">Productivity ↑</option>
              <option value="focus_desc">Focus Score ↓</option>
              <option value="focus_asc">Focus Score ↑</option>
            </select>
          </div>
        </div>
      </div>

      {/* Members Grid */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="animate-spin text-gray-400 dark:text-gray-500" size={32} />
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-white dark:bg-gray-800 rounded-lg p-12 border border-gray-200 dark:border-gray-700 text-center">
          <UserIcon size={48} className="mx-auto mb-4 text-gray-400 dark:text-gray-500" />
          <p className="text-gray-600 dark:text-gray-400 mb-2">No members found</p>
          <p className="text-sm text-gray-500 dark:text-gray-500">Try adjusting your filters or check back later</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMembers.map((member: MemberWithStats) => (
              <div
                key={member.id}
                className="bg-white dark:bg-gray-800 rounded-lg p-5 border border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 transition-colors cursor-pointer"
                onClick={() => handleViewProfile(member.id)}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center">
                      <UserIcon size={24} className="text-gray-400 dark:text-gray-500" />
                    </div>
                    <div>
                      <h3 className="text-gray-900 dark:text-white font-semibold">{member.full_name}</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      member.role === 'ADMIN'
                        ? 'bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300'
                        : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                    }`}>
                      {member.role}
                    </span>
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                      member.is_active
                        ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-400'
                    }`}>
                      {member.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Target size={14} className="text-purple-600 dark:text-purple-400" />
                      <span className="text-xs text-gray-600 dark:text-gray-400">Focus</span>
                    </div>
                    <p className="text-lg font-bold text-gray-900 dark:text-white">{member.focus_score !== null && member.focus_score !== undefined ? member.focus_score.toFixed(1) : 'N/A'}</p>
                  </div>
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <TrendingUp size={14} className="text-blue-600 dark:text-blue-400" />
                      <span className="text-xs text-gray-600 dark:text-gray-400">Productivity</span>
                    </div>
                    <p className="text-lg font-bold text-gray-900 dark:text-white">{member.productivity_score !== null && member.productivity_score !== undefined ? member.productivity_score.toFixed(1) + '%' : 'N/A'}</p>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
                  <span className="text-sm text-gray-600 dark:text-gray-400">View Profile →</span>
                  <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                    <FileText size={14} />
                    <span>{member.total_reports || 0} reports</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
};
