import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminDashboard from '../pages/admin/AdminDashboard';
import { apiRequest } from '../lib/api';

jest.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    can: () => true,
    logout: jest.fn(),
    switchRole: jest.fn(),
    user: {
      name: 'Administrador de Prueba',
      active_role: { name: 'Super Administrador' },
    },
  }),
}));

jest.mock('../lib/api', () => ({ apiRequest: jest.fn() }));

const resumenVacio = {
  hoy: {
    ventas: 0,
    comandas: 0,
    comandas_activas: 0,
    mesas_ocupadas: 0,
    mesas_total: 0,
    ticket_promedio: 0,
  },
  ventas_por_hora: [],
  reservas_recientes: [],
};

describe('AdminDashboard', () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockResolvedValue(resumenVacio);
  });

  it('muestra el resumen y el estado vacío cuando no hay reservas', async () => {
    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { name: 'Dashboard General' })).toBeInTheDocument();
    expect(await screen.findByText('Aún no hay reservas registradas.')).toBeInTheDocument();
    expect(screen.getByText('Ventas del Día')).toBeInTheDocument();
    expect(screen.getByText('Comandas Activas')).toBeInTheDocument();
  });

  it('muestra ventas y reservas obtenidas de la API', async () => {
    apiRequest.mockResolvedValue({
      ...resumenVacio,
      hoy: { ...resumenVacio.hoy, ventas: 194.5, comandas: 2, ticket_promedio: 97.25 },
      reservas_recientes: [{
        id: 301,
        nombre: 'Cliente Dashboard',
        telefono: '999111222',
        dni: '12345678',
        sede: 'Lima',
        fecha: '2026-12-20',
        turno: '19:00',
        personas: 4,
        estado: 'Confirmada',
      }],
    });

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    const tabla = await screen.findByRole('table');
    expect(within(tabla).getByText('Cliente Dashboard')).toBeInTheDocument();
    expect(within(tabla).getByText('999111222')).toBeInTheDocument();
    expect(within(tabla).getByText('12345678')).toBeInTheDocument();
    expect(within(tabla).getByText('Lima')).toBeInTheDocument();
    expect(within(tabla).getByText('2026-12-20 · 19:00')).toBeInTheDocument();
    expect(within(tabla).getByText('4')).toBeInTheDocument();
    expect(within(tabla).getByText('Confirmada')).toBeInTheDocument();
    expect(screen.getByText('S/ 194.50')).toBeInTheDocument();
  });

  it('presenta errores de API sin leer reservas antiguas del navegador', async () => {
    apiRequest.mockRejectedValue(new Error('No se pudo conectar'));

    render(
      <MemoryRouter>
        <AdminDashboard />
      </MemoryRouter>
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo conectar');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
