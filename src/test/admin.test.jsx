import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminLayout from '../components/admin/AdminLayout';

jest.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      name: 'Administrador de Prueba',
      active_role: { name: 'Administrador' },
    },
    can: () => true,
    logout: async () => {},
  }),
}));

function RutaActual() {
  const location = useLocation();
  return <span>Ruta actual: {location.pathname}</span>;
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe('AdminSidebar', () => {
  it('muestra los principales módulos administrativos', () => {
    render(
      <MemoryRouter>
        <AdminSidebar />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Dashboard/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reservas/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Caja y Facturación/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Inventario y Almacén/ })).toBeInTheDocument();
  });

  it('identifica el módulo activo', () => {
    render(
      <MemoryRouter initialEntries={['/admin/reservas']}>
        <AdminSidebar />
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: /Reservas/ })).toHaveClass('active');
  });

  it('cierra la sesión y redirige al login', () => {
    sessionStorage.setItem('mpp_auth_token', 'token-de-prueba');

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AdminSidebar />
        <RutaActual />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Cerrar sesión/ }));

    return screen.findByText('Ruta actual: /login');
  });
});

describe('AdminLayout', () => {
  it('muestra el título y el contenido de la página', () => {
    render(
      <MemoryRouter>
        <AdminLayout title="Prueba administrativa">
          <p>Contenido de prueba</p>
        </AdminLayout>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Prueba administrativa' })).toBeInTheDocument();
    expect(screen.getByText('Contenido de prueba')).toBeInTheDocument();
  });

  it('muestra las reservas nuevas en las notificaciones', () => {
    localStorage.setItem('mpp_reservas', JSON.stringify([
      {
        id: 101,
        nombre: 'Cliente de prueba',
        fecha: '2026-12-15',
        turno: '19:00'
      }
    ]));

    render(
      <MemoryRouter>
        <AdminLayout title="Panel">
          <p>Panel administrativo</p>
        </AdminLayout>
      </MemoryRouter>
    );

    expect(screen.getByRole('button', {
      name: 'Notificaciones: 1 nuevas'
    })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', {
      name: 'Notificaciones: 1 nuevas'
    }));

    expect(screen.getByText('Reservas nuevas')).toBeInTheDocument();
    expect(screen.getByText('Cliente de prueba')).toBeInTheDocument();
  });

  it('marca las notificaciones como vistas al abrirlas', () => {
    localStorage.setItem('mpp_reservas', JSON.stringify([
      {
        id: 202,
        nombre: 'Cliente notificado',
        fecha: '2026-12-16',
        turno: '20:00'
      }
    ]));

    render(
      <MemoryRouter>
        <AdminLayout title="Panel">
          <p>Panel administrativo</p>
        </AdminLayout>
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Notificaciones: 1 nuevas'
    }));

    expect(JSON.parse(
      localStorage.getItem('mpp_admin_reservas_vistas')
    )).toContain('202');

    expect(screen.getByRole('button', {
      name: 'Notificaciones'
    })).toBeInTheDocument();
  });
});
