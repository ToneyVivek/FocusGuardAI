/**
 * Alert Window Component
 * Custom productivity alert window with themed UI and countdown
 */

import React, { useState, useEffect } from 'react';

export type AlertType = 'distraction' | 'break_reminder' | 'long_inactivity' | 'welcome_back';

export interface ProductivitySummary {
  productiveSeconds: number;
  nonProductiveSeconds: number;
  idleSeconds: number;
  focusScore: number;
}

export interface AlertData {
  productivitySummary?: ProductivitySummary;
}

interface AlertWindowProps {
  alertType: AlertType;
  onClose: () => void;
  data?: AlertData;
}

const ALERT_CONFIG: Record<AlertType, { title: string; theme: string }> = {
  distraction: {
    title: 'FocusGuard — You may be distracted',
    theme: 'red-orange',
  },
  break_reminder: {
    title: 'FocusGuard — Time for a break',
    theme: 'amber-orange',
  },
  long_inactivity: {
    title: 'FocusGuard — You\'ve been away',
    theme: 'purple-blue',
  },
  welcome_back: {
    title: 'FocusGuard — Welcome back!',
    theme: 'green',
  },
};

const THEME_COLORS: Record<string, { bg: string; border: string; accent: string; icon: string }> = {
  'red-orange': {
    bg: 'linear-gradient(135deg, #fef2f2 0%, #fff7ed 100%)',
    border: '#f97316',
    accent: '#ef4444',
    icon: '#ef4444',
  },
  'amber-orange': {
    bg: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
    border: '#f59e0b',
    accent: '#f97316',
    icon: '#f59e0b',
  },
  'purple-blue': {
    bg: 'linear-gradient(135deg, #f5f3ff 0%, #e0e7ff 100%)',
    border: '#8b5cf6',
    accent: '#6366f1',
    icon: '#8b5cf6',
  },
  green: {
    bg: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)',
    border: '#22c55e',
    accent: '#10b981',
    icon: '#22c55e',
  },
};

const DARK_THEME_COLORS: Record<string, { bg: string; border: string; accent: string; icon: string }> = {
  'red-orange': {
    bg: 'linear-gradient(135deg, #1c1917 0%, #292524 100%)',
    border: '#f97316',
    accent: '#ef4444',
    icon: '#ef4444',
  },
  'amber-orange': {
    bg: 'linear-gradient(135deg, #1c1917 0%, #292524 100%)',
    border: '#f59e0b',
    accent: '#f97316',
    icon: '#f59e0b',
  },
  'purple-blue': {
    bg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)',
    border: '#8b5cf6',
    accent: '#6366f1',
    icon: '#8b5cf6',
  },
  green: {
    bg: 'linear-gradient(135deg, #052e16 0%, #14532d 100%)',
    border: '#22c55e',
    accent: '#10b981',
    icon: '#22c55e',
  },
};

export const AlertWindow: React.FC<AlertWindowProps> = ({ alertType, onClose, data }) => {
  const [timeLeft, setTimeLeft] = useState(5);
  const [isDark, setIsDark] = useState(false);

  const config = ALERT_CONFIG[alertType];
  const colors = isDark ? DARK_THEME_COLORS[config.theme] : THEME_COLORS[config.theme];

  // Check if productivity summary is available
  const hasProductivityData = data?.productivitySummary &&
    data.productivitySummary.productiveSeconds !== undefined &&
    data.productivitySummary.nonProductiveSeconds !== undefined &&
    data.productivitySummary.idleSeconds !== undefined &&
    data.productivitySummary.focusScore !== undefined;

  // Duration formatter: converts seconds to human-readable string
  const formatDuration = (seconds: number): string => {
    if (seconds < 60) {
      return `${seconds}s`;
    }
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes < 60) {
      return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
    }
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}m` : `${hours}h`;
  };

  // Generate dynamic message based on alert type and data
  const getMessage = (): string => {
    switch (alertType) {
      case 'distraction':
        return 'Your recent activity has been mostly non-productive. Return to your task to stay on track.';
      case 'break_reminder':
        return "You've been working productively for a while. Take a short break to stay fresh.";
      case 'long_inactivity':
        return 'You\'ve been inactive. Your session is paused.';
      case 'welcome_back':
        return 'Welcome back. Take a moment to decide what you want to focus on next.';
      default:
        return 'FocusGuard productivity alert.';
    }
  };

  // Detect dark mode
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setIsDark(mediaQuery.matches);

    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Countdown timer
  useEffect(() => {
    if (timeLeft <= 0) {
      onClose();
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 0.1);
    }, 100);

    return () => clearInterval(timer);
  }, [timeLeft, onClose]);

  const progressPercent = (timeLeft / 5) * 100;

  return (
    <div
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: isDark ? '#0f0f0f' : '#f5f5f5',
        padding: '16px',
        minWidth: '320px',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '420px',
          minWidth: '320px',
          maxHeight: '100%',
          background: colors.bg,
          borderRadius: '16px',
          boxShadow: isDark
            ? '0 20px 40px rgba(0, 0, 0, 0.5)'
            : '0 20px 40px rgba(0, 0, 0, 0.1)',
          border: `2px solid ${colors.border}`,
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: 'none',
            background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
            color: isDark ? '#fff' : '#000',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background 0.2s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.1)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';
          }}
        >
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Content */}
        <div style={{ 
          padding: '32px 24px 24px',
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          overflowX: 'hidden',
        }}>
          {/* Icon */}
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              background: colors.accent,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '20px',
              boxShadow: `0 8px 16px ${colors.icon}33`,
            }}
          >
            <svg width={32} height={32} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>

          {/* Title */}
          <h2
            style={{
              fontSize: '18px',
              fontWeight: '600',
              color: isDark ? '#fff' : '#1a1a1a',
              marginBottom: '12px',
              lineHeight: '1.3',
            }}
          >
            {config.title}
          </h2>

          {/* Message */}
          <p
            style={{
              fontSize: '14px',
              color: isDark ? '#a0a0a0' : '#666',
              lineHeight: '1.5',
              marginBottom: '20px',
              overflowWrap: 'anywhere',
            }}
          >
            {getMessage()}
          </p>

          {/* Productivity Summary */}
          <div
            style={{
              background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
              borderRadius: '12px',
              padding: '16px',
              marginBottom: '20px',
              border: `1px solid ${isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)'}`,
            }}
          >
            <p
              style={{
                fontSize: '12px',
                fontWeight: '600',
                color: isDark ? '#888' : '#888',
                marginBottom: '12px',
                textTransform: 'uppercase',
                letterSpacing: '0.5px',
              }}
            >
              TODAY'S ACTIVITY
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '12px',
              }}
            >
              {/* Productive Time */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    background: '#22c55e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3}>
                    <path d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      color: isDark ? '#888' : '#888',
                      marginBottom: '2px',
                    }}
                  >
                    Productive
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: isDark ? '#fff' : '#1a1a1a',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {hasProductivityData ? formatDuration(data?.productivitySummary?.productiveSeconds || 0) : 'Updating...'}
                  </div>
                </div>
              </div>

              {/* Distractive Time */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    background: '#ef4444',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3}>
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      color: isDark ? '#888' : '#888',
                      marginBottom: '2px',
                    }}
                  >
                    Distractive
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: isDark ? '#fff' : '#1a1a1a',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {hasProductivityData ? formatDuration(data?.productivitySummary?.nonProductiveSeconds || 0) : 'Updating...'}
                  </div>
                </div>
              </div>

              {/* Idle Time */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    background: '#8b5cf6',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3}>
                    <circle cx="12" cy="12" r="10" />
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      color: isDark ? '#888' : '#888',
                      marginBottom: '2px',
                    }}
                  >
                    Idle
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: isDark ? '#fff' : '#1a1a1a',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {hasProductivityData ? formatDuration(data?.productivitySummary?.idleSeconds || 0) : 'Updating...'}
                  </div>
                </div>
              </div>

              {/* Focus Score */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '6px',
                    background: colors.accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={3}>
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '11px',
                      color: isDark ? '#888' : '#888',
                      marginBottom: '2px',
                    }}
                  >
                    Focus Score
                  </div>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: '600',
                      color: isDark ? '#fff' : '#1a1a1a',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {hasProductivityData ? `${data?.productivitySummary?.focusScore ?? 0}%` : 'Updating...'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div
            style={{
              width: '100%',
              height: '4px',
              background: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.1)',
              borderRadius: '2px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${progressPercent}%`,
                height: '100%',
                background: colors.accent,
                transition: 'width 0.1s linear',
                borderRadius: '2px',
              }}
            />
          </div>

          {/* Countdown text */}
          <p
            style={{
              fontSize: '12px',
              color: isDark ? '#808080' : '#999',
              marginTop: '8px',
              textAlign: 'center',
            }}
          >
            Dismissing in {Math.ceil(timeLeft)}s
          </p>
        </div>
      </div>
    </div>
  );
};
