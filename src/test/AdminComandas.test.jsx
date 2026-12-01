import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminComandas from '../pages/admin/AdminComandas';
import { apiRequest } from '../lib/api';
import { useAuth } from '../auth/AuthContext';

jest.mock('../lib/api', () => ({ apiRequest: jest.fn() }));
jest.mock('../auth/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../components/admin/AdminLayout', () => function AdminLayout({ children }) {
  return <main>{children}</main>;
});

const comanda = {
  id: 8,
  numero: 'ORD-8',
  created_at: '2026-12-01T19:00:00Z',
  mesa: { numero: 4 },
  creator: { name: 'Carlos Mendoza' },
  items: [{
    id: 15,
    nombre: 'Ceviche',
    cantidad: 1,
    categoria: 'platos',
    estado: 'Pendiente',
    anulado_at: null,
  }],
};

describe('AdminComandas', () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockResolvedValue([comanda]);
  });

  it('permite a cocina avanzar sus platos hasta Listo', async () => {
    useAuth.mockReturnValue({
      can: () => false,
      canSpecial: (permission) => permission === 'comanda.cambiar_estado',
    });

    render(<AdminComandas />);

    expect(await screen.findByText(/Ceviche/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Marcar En preparación' }));

    await waitFor(() => {
      expect(apiRequest).toHaveBeenCalledWith('/comandas/8/items/15/estado', expect.objectContaining({
        method: 'PATCH',
      }));
    });
  });

  it('solo permite al mozo entregar una comanda que ya está Lista', async () => {
    apiRequest.mockResolvedValue([{
      ...comanda,
      items: [{ ...comanda.items[0], estado: 'Listo' }],
    }]);
    useAuth.mockReturnValue({
      can: () => false,
      canSpecial: (permission) => permission === 'comanda.entregar',
    });

    render(<AdminComandas />);

    expect(await screen.findByRole('button', { name: 'Marcar Entregado' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Marcar En preparación' })).not.toBeInTheDocument();
  });
});
