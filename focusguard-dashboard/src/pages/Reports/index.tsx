/**
 * Reports Page
 * Full reporting system with export, comparison, and history
 */
import React, { useState } from 'react';
import { Download, TrendingUp, History, Building } from 'lucide-react';
import { ReportTypeSelector, getReportDateRange } from '../../components/reports/ReportTypeSelector';
import type { ReportType } from '../../components/reports/ReportTypeSelector';
import { PeriodComparison } from '../../components/reports/PeriodComparison';
import { OrganizationReports } from '../../components/reports/OrganizationReports';
import { ReportHistory, saveReportToHistory } from '../../components/reports/ReportHistory';
import { PerformanceOverview } from '../../components/reports/PerformanceOverview';
import { PerformanceChangeAnalysis } from '../../components/reports/PerformanceChangeAnalysis';
import { TodayVsYesterday } from '../../components/reports/TodayVsYesterday';
import { WeeklyPerformance } from '../../components/reports/WeeklyPerformance';
import { MonthlyPerformance } from '../../components/reports/MonthlyPerformance';
import { ProductivityPatterns } from '../../components/reports/ProductivityPatterns';
import { AreasToImprove } from '../../components/reports/AreasToImprove';
import { WhatsGoingWell } from '../../components/reports/WhatsGoingWell';
import { PersonalRecommendations } from '../../components/reports/PersonalRecommendations';
import { useQuery } from '@tanstack/react-query';
import { dashboardService } from '../../services/dashboard';
import { exportDailyReportToCSV, exportWeeklyReportToCSV, exportMonthlyReportToCSV, exportDailyReportToPDF, exportWeeklyReportToPDF, exportMonthlyReportToPDF, type DailyReportData, type WeeklyReportData, type MonthlyReportData } from '../../utils/exportUtils';
import { useAuth } from '../../contexts/AuthContext';

export const ReportsPage: React.FC = () => {
  const [reportType, setReportType] = useState<ReportType>('weekly');
  const [showComparison, setShowComparison] = useState(false);
  const [showOrgReport, setShowOrgReport] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const { start_date, end_date } = getReportDateRange(reportType);

  // Fetch data for export
  const { data: summary } = useQuery({
    queryKey: ['report', 'summary', start_date, end_date],
    queryFn: () => dashboardService.getUserSummary(start_date, end_date),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const { data: hourlyData } = useQuery({
    queryKey: ['report', 'hourly', start_date],
    queryFn: () => dashboardService.getHourlyAnalytics(start_date),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: reportType === 'daily',
  });

  const { data: trendsData } = useQuery({
    queryKey: ['report', 'trends', start_date, end_date],
    queryFn: () => dashboardService.getUserTrends(start_date, end_date, reportType === 'weekly'),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: reportType === 'weekly' || reportType === 'monthly',
  });

  const handleExportCSV = () => {
    try {
      if (reportType === 'daily' && summary && hourlyData) {
        const dailyData: DailyReportData = {
          date: start_date,
          hourlyData: hourlyData.hourly_data || [],
          summary: {
            productivity: summary.metrics?.total_focus_time > 0 
              ? (summary.metrics?.productive_time / summary.metrics?.total_focus_time) * 100 
              : 0,
            focusScore: summary.focus_score?.score || 0,
            activeTime: summary.metrics?.total_focus_time || 0,
            idleTime: summary.metrics?.idle_time || 0,
            productiveTime: summary.metrics?.productive_time || 0,
            nonProductiveTime: summary.metrics?.non_productive_time || 0,
          },
        };
        exportDailyReportToCSV(dailyData);
        saveReportToHistory('daily', 'csv', start_date, end_date, summary);
      } else if (reportType === 'weekly' && summary && trendsData) {
        const dailyData = trendsData.daily_data.map((day: any) => ({
          date: day.date,
          day: new Date(day.date).toLocaleDateString('en-US', { weekday: 'long' }),
          productivity: day.productivity_score,
          focusScore: day.focus_score,
          activeTime: day.total_active_time,
          idleTime: day.idle_time,
          productiveTime: day.productive_time,
          nonProductiveTime: day.total_active_time - day.productive_time,
        }));
        const weeklyData: WeeklyReportData = {
          startDate: start_date,
          endDate: end_date,
          dailyData,
          summary: {
            productivity: summary.metrics?.total_focus_time > 0 
              ? (summary.metrics?.productive_time / summary.metrics?.total_focus_time) * 100 
              : 0,
            focusScore: summary.focus_score?.score || 0,
            activeTime: summary.metrics?.total_focus_time || 0,
            idleTime: summary.metrics?.idle_time || 0,
            productiveTime: summary.metrics?.productive_time || 0,
            nonProductiveTime: summary.metrics?.non_productive_time || 0,
          },
          previousWeekSummary: trendsData.previous_week_data ? {
            productivity: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.productivity_score, 0) / Object.keys(trendsData.previous_week_data).length,
            focusScore: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.focus_score, 0) / Object.keys(trendsData.previous_week_data).length,
            activeTime: 0, // Not available in previous_week_data
            idleTime: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.idle_time, 0),
            productiveTime: 0, // Not available in previous_week_data
            nonProductiveTime: 0, // Not available in previous_week_data
          } : undefined,
        };
        exportWeeklyReportToCSV(weeklyData);
        saveReportToHistory('weekly', 'csv', start_date, end_date, summary);
      } else if (reportType === 'monthly' && summary && trendsData) {
        // Aggregate daily data into weeks
        const weeklyMap = new Map<number, any>();
        trendsData.daily_data.forEach((day: any) => {
          const date = new Date(day.date);
          const weekNumber = Math.ceil(date.getDate() / 7);
          if (!weeklyMap.has(weekNumber)) {
            weeklyMap.set(weekNumber, {
              weekNumber,
              startDate: day.date,
              endDate: day.date,
              productivitySum: 0,
              focusScoreSum: 0,
              idleTimeSum: 0,
              dayCount: 0,
            });
          }
          const week = weeklyMap.get(weekNumber);
          week.productivitySum += day.productivity_score;
          week.focusScoreSum += day.focus_score;
          week.idleTimeSum += day.idle_time;
          week.dayCount += 1;
          if (day.date > week.endDate) week.endDate = day.date;
        });
        const weeklyData = Array.from(weeklyMap.values()).map((week: any) => ({
          weekNumber: week.weekNumber,
          startDate: week.startDate,
          endDate: week.endDate,
          productivity: week.dayCount > 0 ? week.productivitySum / week.dayCount : 0,
          focusScore: week.dayCount > 0 ? week.focusScoreSum / week.dayCount : 0,
          idleTime: week.idleTimeSum,
        }));
        // Calculate true monthly average
        let totalDailyProductivity = 0;
        let totalTrackedDays = 0;
        trendsData.daily_data.forEach((day: any) => {
          if (day.total_active_time > 0) {
            totalDailyProductivity += day.productivity_score;
            totalTrackedDays += 1;
          }
        });
        const monthlyAverage = totalTrackedDays > 0 ? totalDailyProductivity / totalTrackedDays : 0;
        const sortedByProductivity = [...weeklyData].sort((a, b) => b.productivity - a.productivity);
        const monthlyData: MonthlyReportData = {
          startDate: start_date,
          endDate: end_date,
          weeklyData,
          summary: {
            averageProductivity: monthlyAverage,
            bestWeek: { weekNumber: sortedByProductivity[0]?.weekNumber, productivity: sortedByProductivity[0]?.productivity || 0 },
            lowestWeek: { weekNumber: sortedByProductivity[sortedByProductivity.length - 1]?.weekNumber, productivity: sortedByProductivity[sortedByProductivity.length - 1]?.productivity || 0 },
          },
        };
        exportMonthlyReportToCSV(monthlyData);
        saveReportToHistory('monthly', 'csv', start_date, end_date, summary);
      }
    } catch (error) {
      console.error('Failed to export CSV:', error);
      alert('Failed to export CSV. Please try again.');
    }
  };

  const handleExportPDF = () => {
    try {
      if (reportType === 'daily' && summary && hourlyData) {
        const dailyData: DailyReportData = {
          date: start_date,
          hourlyData: hourlyData.hourly_data || [],
          summary: {
            productivity: summary.metrics?.total_focus_time > 0 
              ? (summary.metrics?.productive_time / summary.metrics?.total_focus_time) * 100 
              : 0,
            focusScore: summary.focus_score?.score || 0,
            activeTime: summary.metrics?.total_focus_time || 0,
            idleTime: summary.metrics?.idle_time || 0,
            productiveTime: summary.metrics?.productive_time || 0,
            nonProductiveTime: summary.metrics?.non_productive_time || 0,
          },
        };
        exportDailyReportToPDF(dailyData);
        saveReportToHistory('daily', 'pdf', start_date, end_date, summary);
      } else if (reportType === 'weekly' && summary && trendsData) {
        const dailyData = trendsData.daily_data.map((day: any) => ({
          date: day.date,
          day: new Date(day.date).toLocaleDateString('en-US', { weekday: 'long' }),
          productivity: day.productivity_score,
          focusScore: day.focus_score,
          activeTime: day.total_active_time,
          idleTime: day.idle_time,
          productiveTime: day.productive_time,
          nonProductiveTime: day.total_active_time - day.productive_time,
        }));
        const weeklyData: WeeklyReportData = {
          startDate: start_date,
          endDate: end_date,
          dailyData,
          summary: {
            productivity: summary.metrics?.total_focus_time > 0 
              ? (summary.metrics?.productive_time / summary.metrics?.total_focus_time) * 100 
              : 0,
            focusScore: summary.focus_score?.score || 0,
            activeTime: summary.metrics?.total_focus_time || 0,
            idleTime: summary.metrics?.idle_time || 0,
            productiveTime: summary.metrics?.productive_time || 0,
            nonProductiveTime: summary.metrics?.non_productive_time || 0,
          },
          previousWeekSummary: trendsData.previous_week_data ? {
            productivity: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.productivity_score, 0) / Object.keys(trendsData.previous_week_data).length,
            focusScore: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.focus_score, 0) / Object.keys(trendsData.previous_week_data).length,
            activeTime: 0,
            idleTime: Object.values(trendsData.previous_week_data).reduce((sum: number, d: any) => sum + d.idle_time, 0),
            productiveTime: 0,
            nonProductiveTime: 0,
          } : undefined,
        };
        exportWeeklyReportToPDF(weeklyData);
        saveReportToHistory('weekly', 'pdf', start_date, end_date, summary);
      } else if (reportType === 'monthly' && summary && trendsData) {
        const weeklyMap = new Map<number, any>();
        trendsData.daily_data.forEach((day: any) => {
          const date = new Date(day.date);
          const weekNumber = Math.ceil(date.getDate() / 7);
          if (!weeklyMap.has(weekNumber)) {
            weeklyMap.set(weekNumber, {
              weekNumber,
              startDate: day.date,
              endDate: day.date,
              productivitySum: 0,
              focusScoreSum: 0,
              idleTimeSum: 0,
              dayCount: 0,
            });
          }
          const week = weeklyMap.get(weekNumber);
          week.productivitySum += day.productivity_score;
          week.focusScoreSum += day.focus_score;
          week.idleTimeSum += day.idle_time;
          week.dayCount += 1;
          if (day.date > week.endDate) week.endDate = day.date;
        });
        const weeklyData = Array.from(weeklyMap.values()).map((week: any) => ({
          weekNumber: week.weekNumber,
          startDate: week.startDate,
          endDate: week.endDate,
          productivity: week.dayCount > 0 ? week.productivitySum / week.dayCount : 0,
          focusScore: week.dayCount > 0 ? week.focusScoreSum / week.dayCount : 0,
          idleTime: week.idleTimeSum,
        }));
        let totalDailyProductivity = 0;
        let totalTrackedDays = 0;
        trendsData.daily_data.forEach((day: any) => {
          if (day.total_active_time > 0) {
            totalDailyProductivity += day.productivity_score;
            totalTrackedDays += 1;
          }
        });
        const monthlyAverage = totalTrackedDays > 0 ? totalDailyProductivity / totalTrackedDays : 0;
        const sortedByProductivity = [...weeklyData].sort((a, b) => b.productivity - a.productivity);
        const monthlyData: MonthlyReportData = {
          startDate: start_date,
          endDate: end_date,
          weeklyData,
          summary: {
            averageProductivity: monthlyAverage,
            bestWeek: { weekNumber: sortedByProductivity[0]?.weekNumber, productivity: sortedByProductivity[0]?.productivity || 0 },
            lowestWeek: { weekNumber: sortedByProductivity[sortedByProductivity.length - 1]?.weekNumber, productivity: sortedByProductivity[sortedByProductivity.length - 1]?.productivity || 0 },
          },
        };
        exportMonthlyReportToPDF(monthlyData);
        saveReportToHistory('monthly', 'pdf', start_date, end_date, summary);
      }
    } catch (error) {
      console.error('Failed to export PDF:', error);
      alert('Failed to export PDF. Please try again.');
    }
  };

  const handleToggleComparison = () => {
    setShowComparison(!showComparison);
    setShowOrgReport(false);
    setShowHistory(false);
  };

  const handleToggleOrgReport = () => {
    setShowOrgReport(!showOrgReport);
    setShowComparison(false);
    setShowHistory(false);
  };

  const handleToggleHistory = () => {
    setShowHistory(!showHistory);
    setShowComparison(false);
    setShowOrgReport(false);
    if (summary && !showHistory) {
      saveReportToHistory(reportType, 'pdf', start_date, end_date, summary);
    }
  };

  return (
    <div className="min-h-0">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Reports</h1>
        <p className="text-gray-600 dark:text-gray-400">Generate, export, and compare productivity reports</p>
      </div>

      {/* Report Type Selector */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Report Type</h2>
        <ReportTypeSelector value={reportType} onChange={setReportType} />
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-4 mb-6">
        <button 
          onClick={handleExportPDF}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Download size={18} />
          Export PDF
        </button>
        <button 
          onClick={handleExportCSV}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
        >
          <Download size={18} />
          Export CSV
        </button>
        <button
          onClick={handleToggleComparison}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            showComparison
              ? 'bg-purple-600 text-white'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
          }`}
        >
          <TrendingUp size={18} />
          Compare Periods
        </button>
        {isAdmin && (
          <button
            onClick={handleToggleOrgReport}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
              showOrgReport
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
            }`}
          >
            <Building size={18} />
            Organization Report
          </button>
        )}
        <button 
          onClick={handleToggleHistory}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
            showHistory
              ? 'bg-gray-600 text-white'
              : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
          }`}
        >
          <History size={18} />
          Report History
        </button>
      </div>

      {/* Compare Periods Panel */}
      {showComparison && (
        <div className="mb-6">
          <PeriodComparison startDate={start_date} endDate={end_date} reportType={reportType} />
        </div>
      )}

      {/* Organization Report Panel (ADMIN only) */}
      {showOrgReport && (
        <div className="mb-6">
          <OrganizationReports startDate={start_date} endDate={end_date} />
        </div>
      )}

      {/* Report History Panel */}
      {showHistory && (
        <div className="mb-6">
          <ReportHistory />
        </div>
      )}

      {/* Performance Overview */}
      <PerformanceOverview startDate={start_date} endDate={end_date} />

      {/* Why Did My Performance Change? */}
      <PerformanceChangeAnalysis startDate={start_date} endDate={end_date} />

      {/* Performance Breakdown - varies by report type */}
      {reportType === 'daily' && (
        <div className="mb-6">
          <TodayVsYesterday />
        </div>
      )}
      {reportType === 'weekly' && (
        <div className="mb-6">
          <WeeklyPerformance />
        </div>
      )}
      {reportType === 'monthly' && (
        <div className="mb-6">
          <MonthlyPerformance startDate={start_date} endDate={end_date} />
        </div>
      )}

      {/* My Productivity Patterns */}
      <ProductivityPatterns startDate={start_date} endDate={end_date} />

      {/* Areas to Improve and What I'm Doing Well */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <AreasToImprove startDate={start_date} endDate={end_date} />
        <WhatsGoingWell startDate={start_date} endDate={end_date} />
      </div>

      {/* Personal Recommendations */}
      <PersonalRecommendations startDate={start_date} endDate={end_date} />
    </div>
  );
};
