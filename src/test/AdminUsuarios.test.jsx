import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import AdminUsuarios from '../pages/admin/AdminUsuarios';
import { apiRequest } from '../lib/api';
import { useAuth } from '../auth/AuthContext';

jest.mock('../lib/api', () => ({ apiRequest: jest.fn() }));
jest.mock('../auth/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../components/admin/AdminLayout', () => function AdminLayout({ children }) {
  return <main>{children}</main>;
});

const accessData = {
  summary: { active_users: 2, role_count: 2, inactive_users: 1 },
  modules: ['dashboard', 'reservas'],
  special_permissions: [],
  can_manage_roles: false,
  roles: [{
    id: 2,
    name: 'Cocina',
    description: 'Prepara los platos.',
    icon: 'chef-hat',
    color: '#ed8936',
    home_screen: 'comandas',
    is_system: false,
    users_count: 1,
    permissions: {
      comandas: { view: true, create: false, edit: false, delete: false, own_only: false },
    },
    special_permissions: ['comanda.cambiar_estado'],
  }],
  users: [{
    id: 4,
    name: 'Luis Flores',
    email: 'luis.chef@mpp.pe',
    active: true,
    last_login_at: null,
    roles: [{ id: 2, name: 'Cocina' }],
  }],
};

describe('AdminUsuarios', () => {
  beforeEach(() => {
    apiRequest.mockReset();
    apiRequest.mockResolvedValue(accessData);
    useAuth.mockReturnValue({ user: { id: 1 } });
  });

  it('calcula el resumen y abre la lista dinámica del rol seleccionado', async () => {
    const { container } = render(<AdminUsuarios />);

    expect(await screen.findByRole('button', { name: /Cocina/ })).toBeInTheDocument();
    expect(container.querySelector('.access-summary-grid').textContent).toContain('2');
    expect(screen.queryByRole('button', { name: /\+ Agregar rol/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Cocina/ }));

    expect(await screen.findByText('Luis Flores')).toBeInTheDocument();
    expect(screen.getByText('luis.chef@mpp.pe')).toBeInTheDocument();
    expect(document.querySelector('.access-permission-chips').textContent).toContain('Comandas');
    expect(screen.getByText('Cambiar estado de comanda')).toBeInTheDocument();
  });

  it('inicia un rol personalizado sin permisos', async () => {
    apiRequest.mockResolvedValue({ ...accessData, can_manage_roles: true });
    render(<AdminUsuarios />);
    fireEvent.click(await screen.findByRole('button', { name: /\+ Agregar rol/ }));

    const dialog = screen.getByRole('dialog');
    const checkboxes = within(dialog).getAllByRole('checkbox');
    expect(checkboxes.every((checkbox) => !checkbox.checked)).toBe(true);
    expect(within(dialog).getByRole('button', { name: 'Guardar rol' })).toBeDisabled();
  });
});
