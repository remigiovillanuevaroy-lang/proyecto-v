import React from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import AdminMenu from '../pages/admin/AdminMenu';

jest.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    can: () => true,
    canSpecial: () => true,
  }),
}));

const productos = [
  {
    id: 1,
    nombre: 'Ceviche',
    categoria: 'platos',
    precio: 35,
    descripcion: 'Pescado fresco',
    disponible: true,
    activo: true
  },
  {
    id: 2,
    nombre: 'Maracuyá',
    categoria: 'bebidas',
    precio: 12,
    descripcion: 'Jugo natural',
    disponible: true,
    activo: true
  }
];
const crearMock = typeof jest !== 'undefined' ? jest.fn : vi.fn;

function renderAdminMenu() {
  return render(
    <MemoryRouter>
      <AdminMenu />
    </MemoryRouter>
  );
}

describe('AdminMenu', () => {
  beforeEach(() => {
    global.fetch = crearMock().mockResolvedValue({
      ok: true,
      json: async () => productos
    });
  });

  afterEach(() => {
    cleanup();
    delete global.fetch;
  });

  it('filtra los productos por búsqueda y categoría', async () => {
    renderAdminMenu();

    expect(await screen.findByText('Ceviche')).toBeInTheDocument();
    expect(screen.getByText('Maracuyá')).toBeInTheDocument();

    await userEvent.type(
      screen.getByPlaceholderText('Buscar plato o bebida por nombre...'),
      'maracuyá'
    );

    expect(screen.getByText('Total registros: 1')).toBeInTheDocument();
    expect(screen.getByText('Maracuyá')).toBeInTheDocument();
    expect(screen.queryByText('Ceviche')).not.toBeInTheDocument();
  });

  it('actualiza la disponibilidad a través de la API', async () => {
    const productoActualizado = { ...productos[0], disponible: false };
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => productos
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => productoActualizado
      });

    renderAdminMenu();

    await userEvent.click((await screen.findAllByRole('button', { name: '● Activo' }))[0]);

    expect(global.fetch).toHaveBeenLastCalledWith(
      'http://127.0.0.1:8000/api/platos/1',
      expect.objectContaining({ method: 'PATCH' })
    );
    expect(await screen.findByRole('button', { name: '○ Agotado' })).toBeInTheDocument();
  });

  it('oculta y vuelve a mostrar un producto sin eliminarlo', async () => {
    const productoOculto = { ...productos[0], activo: false };
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => productos
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => productoOculto
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => productos[0]
      });

    renderAdminMenu();

    const filaCeviche = (await screen.findByText('Ceviche')).closest('tr');
    await userEvent.click(within(filaCeviche).getByRole('button', { name: /Ocultar/ }));
    expect(await screen.findByText('Producto ocultado del catálogo.')).toBeInTheDocument();
    expect(within(filaCeviche).getByRole('button', { name: /Mostrar/ })).toBeInTheDocument();

    await userEvent.click(within(filaCeviche).getByRole('button', { name: /Mostrar/ }));
    expect(await screen.findByText('Producto mostrado en el catálogo.')).toBeInTheDocument();
    expect(within(filaCeviche).getByRole('button', { name: /Ocultar/ })).toBeInTheDocument();

    expect(global.fetch).toHaveBeenNthCalledWith(
      2,
      'http://127.0.0.1:8000/api/platos/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ activo: false })
      })
    );
    expect(global.fetch).toHaveBeenNthCalledWith(
      3,
      'http://127.0.0.1:8000/api/platos/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({ activo: true })
      })
    );
  });
});
