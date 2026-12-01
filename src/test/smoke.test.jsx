import React from 'react';
import { render, screen } from '@testing-library/react';

describe('Configuracion de pruebas', function () {
  it('renderiza un elemento y lo encuentra en pantalla', function () {
    render(React.createElement('h1', null, 'Sistema de restaurante'));
    expect(screen.getByText('Sistema de restaurante')).toBeInTheDocument();
  });
});
