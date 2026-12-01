import React from 'react';
import { render, screen } from '@testing-library/react';
import ErrorBoundary from '../components/ErrorBoundary';

function ComponenteConError() {
  throw new Error('Error de prueba');
}

describe('ErrorBoundary', () => {
  it('muestra una opción controlada de recuperación ante errores de renderizado', () => {
    const errorOriginal = console.error;
    console.error = () => {};

    try {
      render(
        <ErrorBoundary>
          <ComponenteConError />
        </ErrorBoundary>
      );

      expect(screen.getByRole('alert')).toHaveTextContent('Algo salió mal');
      expect(screen.getByRole('button', { name: 'Volver a cargar' })).toBeInTheDocument();
    } finally {
      console.error = errorOriginal;
    }
  });
});
