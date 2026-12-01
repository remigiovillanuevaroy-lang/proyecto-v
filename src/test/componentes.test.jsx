import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Footer from '../components/Footer';
import Navbar from '../components/Navbar';

describe('Componente Footer', () => {
  it('muestra los enlaces principales de navegacion', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Inicio' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Reservas' })).toHaveAttribute('href', '/reservas');
  });

  it('muestra la informacion de contacto', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(screen.getByText('Av. Principal 123, Lima, Perú')).toBeInTheDocument();
    expect(screen.getByText('+51 997 568 990')).toBeInTheDocument();
  });

  it('muestra el Libro de Reclamaciones y las redes sociales', () => {
    render(<MemoryRouter><Footer /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Ir al Libro de Reclamaciones' })).toHaveAttribute('href', '/reclamaciones');
    expect(screen.getByRole('link', { name: 'Facebook' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Instagram' })).toBeInTheDocument();
  });
});

describe('Componente Navbar', () => {
  it('muestra el logo y los accesos principales', () => {
    render(<MemoryRouter><Navbar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Reservar Mesa' })).toHaveAttribute('href', '/reservas');
    expect(screen.getByRole('link', { name: 'Login' })).toHaveAttribute('href', '/login');
  });

  it('marca como activo el enlace de la pagina actual', () => {
    render(<MemoryRouter initialEntries={['/carta']}><Navbar /></MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Carta' })).toHaveClass('active');
  });
});
