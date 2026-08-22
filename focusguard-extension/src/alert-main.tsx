/**
 * Alert Window Entry Point
 * Renders the custom alert window based on URL parameters
 */

import React from 'react';
import ReactDOM from 'react-dom/client';
import { AlertWindow, type ProductivitySummary } from './components/AlertWindow';
import type { AlertType } from './components/AlertWindow';

interface AlertData {
  productivitySummary?: ProductivitySummary;
}

// Get alert type and data from URL query parameters
const urlParams = new URLSearchParams(window.location.search);
const alertTypeParam = urlParams.get('type') as AlertType;

// Parse alert data if present
let alertData: AlertData | undefined;
const dataParam = urlParams.get('data');
if (dataParam) {
  try {
    alertData = JSON.parse(dataParam) as AlertData;
    console.log('[POPUP DATA TRACE] alert-main.tsx parsed alert data');
    console.log('[POPUP DATA TRACE] alert type:', alertTypeParam);
    console.log('[POPUP DATA TRACE] full alertData:', JSON.stringify(alertData, null, 2));
    console.log('[POPUP DATA TRACE] productivitySummary:', JSON.stringify(alertData.productivitySummary, null, 2));
  } catch (error) {
    console.error('[ALERT WINDOW] Failed to parse alert data:', error);
  }
}

const handleClose = () => {
  window.close();
};

// Render the alert window
const root = ReactDOM.createRoot(document.getElementById('root')!);

if (alertTypeParam && ['distraction', 'break_reminder', 'long_inactivity', 'welcome_back'].includes(alertTypeParam)) {
  root.render(
    <React.StrictMode>
      <AlertWindow alertType={alertTypeParam} onClose={handleClose} data={alertData} />
    </React.StrictMode>
  );
} else {
  // Fallback if no valid alert type provided
  root.render(
    <React.StrictMode>
      <div style={{ padding: '20px', textAlign: 'center' }}>
        <h2>FocusGuard Alert</h2>
        <p>Invalid alert type</p>
      </div>
    </React.StrictMode>
  );
}
