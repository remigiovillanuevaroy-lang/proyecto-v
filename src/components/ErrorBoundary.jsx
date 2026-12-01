import React from 'react';
import { reportError } from '../monitoring';

export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    reportError(error, {
      source: 'react-error-boundary',
      componentStack: info.componentStack
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeContent: 'center',
            gap: '12px',
            padding: '24px',
            background: '#0c0a09',
            color: '#fff',
            textAlign: 'center'
          }}
        >
          <h1>Algo salió mal</h1>
          <p>La página encontró un error inesperado. Intenta cargarla nuevamente.</p>
          <button
            type="button"
            className="btn-gold"
            onClick={() => window.location.reload()}
          >
            Volver a cargar
          </button>
        </main>
      );
    }

    return this.props.children;
  }
}
