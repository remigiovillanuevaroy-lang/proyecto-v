import { getCLS, getFID, getLCP } from 'web-vitals';

let monitoringStarted = false;

export function reportError(error, context = {}) {
  const details = error instanceof Error
    ? { message: error.message, stack: error.stack }
    : { message: String(error) };

  console.error('[restaurante:error]', { ...details, ...context });
}

function reportMetric(metric) {
  console.info('[restaurante:performance]', {
    name: metric.name,
    value: metric.value,
    rating: metric.rating
  });
}

export function startMonitoring() {
  if (typeof window === 'undefined' || monitoringStarted) return;

  monitoringStarted = true;
  window.addEventListener('error', (event) => {
    reportError(event.error || event.message, { source: 'window.error' });
  });
  window.addEventListener('unhandledrejection', (event) => {
    reportError(event.reason, { source: 'unhandledrejection' });
  });

  if (process.env.NODE_ENV !== 'production') {
    getCLS(reportMetric);
    getFID(reportMetric);
    getLCP(reportMetric);
  }
}
