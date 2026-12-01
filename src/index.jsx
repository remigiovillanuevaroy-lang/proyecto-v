import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './echo';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { startMonitoring } from './monitoring';

const root = ReactDOM.createRoot(document.getElementById('root'));

startMonitoring();

root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
