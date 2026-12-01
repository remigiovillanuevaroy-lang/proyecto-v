import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AdminPOS from '../pages/admin/AdminPOS';
import { apiRequest } from '../lib/api';

jest.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: { name: 'Mozo de Prueba' },
    can: () => true,
    canSpecial: () => true,
  }),
}));

jest.mock('../lib/api', () => ({ apiRequest: jest.fn() }));

describe('AdminPOS', () => {
  it('persiste una comanda, agrega productos y cobra liberando la mesa', async () => {
    let mesas = [{ id: 2, numero: '02', capacidad: 2, estado: 'Libre', habilitada: true }];
    let comandas = [];
    const platos = [{
      id: 7,
      nombre: 'Ceviche Clásico MPP',
      precio: '35.00',
      activo: true,
      disponible: true,
    }];

    apiRequest.mockImplementation((path, options = {}) => {
      if (path === '/mesas') return Promise.resolve(mesas);
      if (path === '/comandas?estado=Abierta') return Promise.resolve(comandas);
      if (path === '/platos') return Promise.resolve(platos);
      if (path === '/personal') return Promise.resolve([]);
      if (path === '/comandas' && options.method === 'POST') {
        const { mesa_id: mesaId } = JSON.parse(options.body);
        const mesa = mesas.find((item) => item.id === mesaId);
        mesa.estado = 'Ocupada';
        comandas = [{
          id: 10,
          numero: 'ORD-20261130-000010',
          mesa_id: mesaId,
          mesa: { ...mesa },
          personal: null,
          items: [],
          subtotal: '0.00',
          igv: '0.00',
          total: '0.00',
        }];
        return Promise.resolve({ comanda: comandas[0] });
      }
      if (path === '/comandas/10/items') {
        const { plato_id: platoId, cantidad } = JSON.parse(options.body);
        const plato = platos.find((item) => item.id === platoId);
        const total = Number(plato.precio) * cantidad;
        comandas = [{
          ...comandas[0],
          items: [{ id: 1, nombre: plato.nombre, cantidad, subtotal: total }],
          subtotal: '29.66',
          igv: '5.34',
          total: '35.00',
        }];
        return Promise.resolve({ comanda: comandas[0] });
      }
      if (path === '/comandas/10/cobrar') {
        comandas = [];
        mesas[0].estado = 'Libre';
        return Promise.resolve({ mensaje: 'Comanda cobrada.' });
      }
      return Promise.reject(new Error(`Unexpected API request: ${path}`));
    });

    render(
      <MemoryRouter>
        <AdminPOS />
      </MemoryRouter>
    );

    await userEvent.click(await screen.findByRole('button', { name: 'MESA 02' }));
    await userEvent.click(screen.getByRole('button', { name: /Abrir Comanda/ }));
    await screen.findAllByText('ORD-20261130-000010');
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Producto' }), '7');
    await userEvent.click(screen.getByRole('button', { name: 'Agregar' }));

    expect(await screen.findByText('Ceviche Clásico MPP')).toBeInTheDocument();
    const cobrar = await screen.findByRole('button', { name: /Cobrar y Liberar Mesa.*35\.00/ });
    await userEvent.click(cobrar);

    expect(apiRequest).toHaveBeenCalledWith('/comandas', expect.objectContaining({ method: 'POST' }));
    expect(apiRequest).toHaveBeenCalledWith('/comandas/10/items', expect.objectContaining({ method: 'POST' }));
    expect(apiRequest).toHaveBeenCalledWith('/comandas/10/cobrar', expect.objectContaining({ method: 'POST' }));
    expect(await screen.findByText('Esta mesa se encuentra libre en este momento.')).toBeInTheDocument();
  });
});
