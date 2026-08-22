/**
 * Export utilities for Reports
 * Handles CSV and PDF export generation
 */
import jsPDF from 'jspdf';

export interface DailyReportData {
  date: string;
  hourlyData?: Array<{
    hour: number;
    productivity: number;
    focusScore?: number;
    activeTime: number;
    productiveTime: number;
    idleTime: number;
    nonProductiveTime?: number;
  }>;
  summary: {
    productivity: number;
    focusScore: number;
    activeTime: number;
    idleTime: number;
    productiveTime: number;
    nonProductiveTime: number;
  };
}

export interface WeeklyReportData {
  startDate: string;
  endDate: string;
  dailyData: Array<{
    date: string;
    day: string;
    productivity: number;
    focusScore: number;
    activeTime: number;
    idleTime: number;
    productiveTime: number;
    nonProductiveTime: number;
  }>;
  summary: {
    productivity: number;
    focusScore: number;
    activeTime: number;
    idleTime: number;
    productiveTime: number;
    nonProductiveTime: number;
  };
  previousWeekSummary?: {
    productivity: number;
    focusScore: number;
    activeTime: number;
    idleTime: number;
    productiveTime: number;
    nonProductiveTime: number;
  };
}

export interface MonthlyReportData {
  startDate: string;
  endDate: string;
  weeklyData: Array<{
    weekNumber: number;
    startDate: string;
    endDate: string;
    productivity: number;
    focusScore: number;
    idleTime: number;
    previousWeek?: {
      productivity: number;
      focusScore: number;
      idleTime: number;
    };
  }>;
  summary: {
    averageProductivity: number;
    bestWeek: { weekNumber: number; productivity: number };
    lowestWeek: { weekNumber: number; productivity: number };
  };
  previousMonthSummary?: {
    productivity: number;
    focusScore: number;
    activeTime: number;
    idleTime: number;
    productiveTime: number;
    nonProductiveTime: number;
  };
}

/**
 * Format seconds to human-readable time
 */
export function formatTime(seconds: number): string {
  if (seconds === 0) return '0m';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/**
 * Export Daily Report to CSV
 */
export function exportDailyReportToCSV(data: DailyReportData): void {
  const rows: string[][] = [];
  
  // Summary section
  rows.push(['FocusGuard Daily Productivity Report']);
  rows.push([`Date: ${data.date}`]);
  rows.push([]);
  rows.push(['Performance Overview']);
  rows.push(['Metric', 'Value']);
  rows.push(['Productivity', `${data.summary.productivity.toFixed(1)}%`]);
  rows.push(['Focus Score', `${data.summary.focusScore.toFixed(1)}%`]);
  rows.push(['Active Time', formatTime(data.summary.activeTime)]);
  rows.push(['Idle Time', formatTime(data.summary.idleTime)]);
  rows.push(['Productive Time', formatTime(data.summary.productiveTime)]);
  rows.push(['Non-Productive Time', formatTime(data.summary.nonProductiveTime)]);
  rows.push([]);
  
  // Hourly breakdown
  if (data.hourlyData && data.hourlyData.length > 0) {
    rows.push(['Hourly Performance']);
    rows.push(['Hour', 'Productivity', 'Focus Score', 'Active Time', 'Productive Time', 'Idle Time', 'Non-Productive Time']);
    data.hourlyData.forEach(hour => {
      rows.push([
        hour.hour.toString(),
        `${hour.productivity.toFixed(1)}%`,
        hour.focusScore !== undefined ? `${hour.focusScore.toFixed(1)}%` : 'N/A',
        formatTime(hour.activeTime),
        formatTime(hour.productiveTime),
        formatTime(hour.idleTime),
        hour.nonProductiveTime !== undefined ? formatTime(hour.nonProductiveTime) : 'N/A'
      ]);
    });
  }
  
  downloadCSV(rows, `daily-report-${data.date}.csv`);
}

/**
 * Export Weekly Report to CSV
 */
export function exportWeeklyReportToCSV(data: WeeklyReportData): void {
  const rows: string[][] = [];
  
  // Summary section
  rows.push(['FocusGuard Weekly Productivity Report']);
  rows.push([`Week: ${data.startDate} to ${data.endDate}`]);
  rows.push([]);
  rows.push(['Performance Overview']);
  rows.push(['Metric', 'Value']);
  rows.push(['Productivity', `${data.summary.productivity.toFixed(1)}%`]);
  rows.push(['Focus Score', `${data.summary.focusScore.toFixed(1)}%`]);
  rows.push(['Active Time', formatTime(data.summary.activeTime)]);
  rows.push(['Idle Time', formatTime(data.summary.idleTime)]);
  rows.push(['Productive Time', formatTime(data.summary.productiveTime)]);
  rows.push(['Non-Productive Time', formatTime(data.summary.nonProductiveTime)]);
  rows.push([]);
  
  // Comparison with previous week
  if (data.previousWeekSummary) {
    rows.push(['This Week vs Last Week']);
    rows.push(['Metric', 'Current', 'Previous Week', 'Change']);
    const metrics = [
      { name: 'Productivity', current: data.summary.productivity, previous: data.previousWeekSummary.productivity, isTime: false },
      { name: 'Focus Score', current: data.summary.focusScore, previous: data.previousWeekSummary.focusScore, isTime: false },
      { name: 'Active Time', current: data.summary.activeTime, previous: data.previousWeekSummary.activeTime, isTime: true },
      { name: 'Idle Time', current: data.summary.idleTime, previous: data.previousWeekSummary.idleTime, isTime: true },
      { name: 'Productive Time', current: data.summary.productiveTime, previous: data.previousWeekSummary.productiveTime, isTime: true },
      { name: 'Non-Productive Time', current: data.summary.nonProductiveTime, previous: data.previousWeekSummary.nonProductiveTime, isTime: true },
    ];
    metrics.forEach(metric => {
      const change = calculateChange(metric.current, metric.previous, metric.isTime);
      rows.push([
        metric.name,
        metric.isTime ? formatTime(metric.current) : `${metric.current.toFixed(1)}%`,
        metric.isTime ? formatTime(metric.previous) : `${metric.previous.toFixed(1)}%`,
        change
      ]);
    });
    rows.push([]);
  }
  
  // Daily breakdown
  rows.push(['Daily Breakdown']);
  rows.push(['Date', 'Day', 'Productivity', 'Focus Score', 'Active Time', 'Idle Time', 'Productive Time', 'Non-Productive Time']);
  data.dailyData.forEach(day => {
    rows.push([
      day.date,
      day.day,
      `${day.productivity.toFixed(1)}%`,
      `${day.focusScore.toFixed(1)}%`,
      formatTime(day.activeTime),
      formatTime(day.idleTime),
      formatTime(day.productiveTime),
      formatTime(day.nonProductiveTime)
    ]);
  });
  
  downloadCSV(rows, `weekly-report-${data.startDate}-to-${data.endDate}.csv`);
}

/**
 * Export Monthly Report to CSV
 */
export function exportMonthlyReportToCSV(data: MonthlyReportData): void {
  const rows: string[][] = [];
  
  // Summary section
  rows.push(['FocusGuard Monthly Productivity Report']);
  rows.push([`Month: ${data.startDate} to ${data.endDate}`]);
  rows.push([]);
  rows.push(['Monthly Performance']);
  rows.push(['Average Productivity', `${data.summary.averageProductivity.toFixed(1)}%`]);
  rows.push(['Best Week', `Week ${data.summary.bestWeek.weekNumber} (${data.summary.bestWeek.productivity.toFixed(1)}%)`]);
  rows.push(['Lowest Week', `Week ${data.summary.lowestWeek.weekNumber} (${data.summary.lowestWeek.productivity.toFixed(1)}%)`]);
  rows.push([]);
  
  // Weekly breakdown
  rows.push(['Weekly Breakdown']);
  rows.push(['Week', 'Date Range', 'Productivity', 'Focus Score', 'Idle Time', 'Previous Productivity', 'Previous Focus Score', 'Previous Idle Time', 'Productivity Change', 'Focus Change', 'Idle Change']);
  data.weeklyData.forEach(week => {
    const productivityChange = week.previousWeek 
      ? calculateChange(week.productivity, week.previousWeek.productivity, false)
      : 'N/A';
    const focusChange = week.previousWeek
      ? calculateChange(week.focusScore, week.previousWeek.focusScore, false)
      : 'N/A';
    const idleChange = week.previousWeek
      ? calculateChange(week.idleTime, week.previousWeek.idleTime, true)
      : 'N/A';
    
    rows.push([
      `Week ${week.weekNumber}`,
      `${week.startDate} - ${week.endDate}`,
      `${week.productivity.toFixed(1)}%`,
      `${week.focusScore.toFixed(1)}%`,
      formatTime(week.idleTime),
      week.previousWeek ? `${week.previousWeek.productivity.toFixed(1)}%` : 'N/A',
      week.previousWeek ? `${week.previousWeek.focusScore.toFixed(1)}%` : 'N/A',
      week.previousWeek ? formatTime(week.previousWeek.idleTime) : 'N/A',
      productivityChange,
      focusChange,
      idleChange
    ]);
  });
  
  downloadCSV(rows, `monthly-report-${data.startDate}-to-${data.endDate}.csv`);
}

/**
 * Export Daily Report to PDF
 */
export function exportDailyReportToPDF(data: DailyReportData): void {
  const doc = new jsPDF();
  let y = 20;
  
  // Title
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('FocusGuard Daily Productivity Report', 20, y);
  y += 15;
  
  // Date
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Date: ${data.date}`, 20, y);
  y += 20;
  
  // Performance Overview
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Performance Overview', 20, y);
  y += 10;
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  const metrics = [
    ['Productivity', `${data.summary.productivity.toFixed(1)}%`],
    ['Focus Score', `${data.summary.focusScore.toFixed(1)}%`],
    ['Active Time', formatTime(data.summary.activeTime)],
    ['Idle Time', formatTime(data.summary.idleTime)],
    ['Productive Time', formatTime(data.summary.productiveTime)],
    ['Non-Productive Time', formatTime(data.summary.nonProductiveTime)],
  ];
  
  metrics.forEach(([label, value]) => {
    doc.text(`${label}: ${value}`, 25, y);
    y += 7;
  });
  y += 10;
  
  // Hourly Performance
  if (data.hourlyData && data.hourlyData.length > 0) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('Hourly Performance', 20, y);
    y += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    
    // Header
    doc.setFont('helvetica', 'bold');
    doc.text('Hour', 25, y);
    doc.text('Productivity', 60, y);
    doc.text('Focus Score', 100, y);
    doc.text('Active Time', 140, y);
    doc.text('Idle Time', 180, y);
    y += 7;
    
    doc.setFont('helvetica', 'normal');
    data.hourlyData.forEach(hour => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      doc.text(hour.hour.toString(), 25, y);
      doc.text(`${hour.productivity.toFixed(1)}%`, 60, y);
      doc.text(hour.focusScore !== undefined ? `${hour.focusScore.toFixed(1)}%` : 'N/A', 100, y);
      doc.text(formatTime(hour.activeTime), 140, y);
      doc.text(formatTime(hour.idleTime), 180, y);
      y += 7;
    });
  }
  
  doc.save(`daily-report-${data.date}.pdf`);
}

/**
 * Export Weekly Report to PDF
 */
export function exportWeeklyReportToPDF(data: WeeklyReportData): void {
  const doc = new jsPDF();
  let y = 20;
  
  // Title
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('FocusGuard Weekly Productivity Report', 20, y);
  y += 15;
  
  // Date range
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Week: ${data.startDate} to ${data.endDate}`, 20, y);
  y += 20;
  
  // Performance Overview
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Performance Overview', 20, y);
  y += 10;
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  const metrics = [
    ['Productivity', `${data.summary.productivity.toFixed(1)}%`],
    ['Focus Score', `${data.summary.focusScore.toFixed(1)}%`],
    ['Active Time', formatTime(data.summary.activeTime)],
    ['Idle Time', formatTime(data.summary.idleTime)],
    ['Productive Time', formatTime(data.summary.productiveTime)],
    ['Non-Productive Time', formatTime(data.summary.nonProductiveTime)],
  ];
  
  metrics.forEach(([label, value]) => {
    doc.text(`${label}: ${value}`, 25, y);
    y += 7;
  });
  y += 15;
  
  // Comparison with previous week
  if (data.previousWeekSummary) {
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('This Week vs Last Week', 20, y);
    y += 10;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Metric', 25, y);
    doc.text('Current', 70, y);
    doc.text('Previous', 110, y);
    doc.text('Change', 145, y);
    y += 7;
    
    doc.setFont('helvetica', 'normal');
    const comparisonMetrics = [
      { name: 'Productivity', current: data.summary.productivity, previous: data.previousWeekSummary.productivity, isTime: false },
      { name: 'Focus Score', current: data.summary.focusScore, previous: data.previousWeekSummary.focusScore, isTime: false },
      { name: 'Active Time', current: data.summary.activeTime, previous: data.previousWeekSummary.activeTime, isTime: true },
      { name: 'Idle Time', current: data.summary.idleTime, previous: data.previousWeekSummary.idleTime, isTime: true },
      { name: 'Productive Time', current: data.summary.productiveTime, previous: data.previousWeekSummary.productiveTime, isTime: true },
      { name: 'Non-Productive Time', current: data.summary.nonProductiveTime, previous: data.previousWeekSummary.nonProductiveTime, isTime: true },
    ];
    
    comparisonMetrics.forEach(metric => {
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
      const change = calculateChangeForPDF(metric.current, metric.previous, metric.isTime);
      doc.text(metric.name, 25, y);
      doc.text(metric.isTime ? formatTime(metric.current) : `${metric.current.toFixed(1)}%`, 70, y);
      doc.text(metric.isTime ? formatTime(metric.previous) : `${metric.previous.toFixed(1)}%`, 110, y);
      doc.text(change, 145, y);
      y += 7;
    });
    y += 10;
  }
  
  // Daily Breakdown
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Daily Breakdown', 20, y);
  y += 10;
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Date', 25, y);
  doc.text('Day', 60, y);
  doc.text('Productivity', 95, y);
  doc.text('Focus Score', 130, y);
  doc.text('Idle Time', 165, y);
  y += 7;
  
  doc.setFont('helvetica', 'normal');
  data.dailyData.forEach(day => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(day.date, 25, y);
    doc.text(day.day.substring(0, 3), 60, y);
    doc.text(`${day.productivity.toFixed(1)}%`, 95, y);
    doc.text(`${day.focusScore.toFixed(1)}%`, 130, y);
    doc.text(formatTime(day.idleTime), 165, y);
    y += 7;
  });
  
  doc.save(`weekly-report-${data.startDate}-to-${data.endDate}.pdf`);
}

/**
 * Export Monthly Report to PDF
 */
export function exportMonthlyReportToPDF(data: MonthlyReportData): void {
  const doc = new jsPDF();
  let y = 20;
  
  // Title
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text('FocusGuard Monthly Productivity Report', 20, y);
  y += 15;
  
  // Month
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Month: ${data.startDate} to ${data.endDate}`, 20, y);
  y += 20;
  
  // Monthly Performance
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Monthly Performance', 20, y);
  y += 10;
  
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.text(`Average Productivity: ${data.summary.averageProductivity.toFixed(1)}%`, 25, y);
  y += 7;
  doc.text(`Best Week: Week ${data.summary.bestWeek.weekNumber} (${data.summary.bestWeek.productivity.toFixed(1)}%)`, 25, y);
  y += 7;
  doc.text(`Lowest Week: Week ${data.summary.lowestWeek.weekNumber} (${data.summary.lowestWeek.productivity.toFixed(1)}%)`, 25, y);
  y += 15;
  
  // Weekly Breakdown
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Weekly Breakdown', 20, y);
  y += 10;
  
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Week', 25, y);
  doc.text('Date Range', 50, y);
  doc.text('Productivity', 110, y);
  doc.text('Focus Score', 140, y);
  doc.text('Idle Time', 170, y);
  y += 7;
  
  doc.setFont('helvetica', 'normal');
  data.weeklyData.forEach(week => {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(`Week ${week.weekNumber}`, 25, y);
    doc.text(`${week.startDate} - ${week.endDate}`, 50, y);
    doc.text(`${week.productivity.toFixed(1)}%`, 110, y);
    doc.text(`${week.focusScore.toFixed(1)}%`, 140, y);
    doc.text(formatTime(week.idleTime), 170, y);
    y += 7;
  });
  
  doc.save(`monthly-report-${data.startDate}-to-${data.endDate}.pdf`);
}

/**
 * Calculate change between two values for CSV export (with arrows)
 */
function calculateChange(current: number, previous: number, isTime: boolean): string {
  const diff = current - previous;
  if (Math.abs(diff) < 0.01 && !isTime) return '→ 0';
  if (Math.abs(diff) < 1 && isTime) return '→ 0';
  
  const displayValue = isTime ? formatTime(Math.abs(diff)) : `${Math.abs(diff).toFixed(1)} pp`;
  const arrow = diff > 0 ? '↑' : '↓';
  
  return `${arrow} ${displayValue}`;
}

/**
 * Calculate change between two values for PDF export (ASCII signed values)
 */
function calculateChangeForPDF(current: number, previous: number, isTime: boolean): string {
  const diff = current - previous;
  if (Math.abs(diff) < 0.01 && !isTime) return '0';
  if (Math.abs(diff) < 1 && isTime) return '0';
  
  const sign = diff > 0 ? '+' : '-';
  
  if (isTime) {
    // Format time without spaces: +6h20m or -10h52m
    const absDiff = Math.abs(diff);
    const hours = Math.floor(absDiff / 3600);
    const minutes = Math.floor((absDiff % 3600) / 60);
    
    if (hours > 0 && minutes > 0) {
      return `${sign}${hours}h${minutes}m`;
    } else if (hours > 0) {
      return `${sign}${hours}h`;
    } else {
      return `${sign}${minutes}m`;
    }
  } else {
    // Format percentage: +10.1 pp or -10.1 pp
    return `${sign}${Math.abs(diff).toFixed(1)} pp`;
  }
}

/**
 * Download data as CSV file
 */
function downloadCSV(rows: string[][], filename: string): void {
  const csvContent = rows.map(row => 
    row.map(cell => {
      // Escape quotes and wrap in quotes if contains comma or quote
      const cellStr = String(cell);
      if (cellStr.includes(',') || cellStr.includes('"') || cellStr.includes('\n')) {
        return `"${cellStr.replace(/"/g, '""')}"`;
      }
      return cellStr;
    }).join(',')
  ).join('\n');
  
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
}
