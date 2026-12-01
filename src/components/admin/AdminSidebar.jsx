import React from 'react';
import '../../styles/Admin/AdminSidebar.css';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  FaTachometerAlt,
  FaUtensils,
  FaBookOpen,
  FaBoxes,
  FaCashRegister,
  FaUsers,
  FaChartLine,
  FaClipboardList,
  FaUserCog
} from 'react-icons/fa';
import { RiReservedFill } from 'react-icons/ri';
import { homePathFor, useAuth } from '../../auth/AuthContext';

export default function AdminSidebar() {
  const navigate = useNavigate();
  const { user, can, logout, switchRole } = useAuth();
  const [logoutError, setLogoutError] = React.useState('');
  const [switchError, setSwitchError] = React.useState('');
  const [puestosAbiertos, setPuestosAbiertos] = React.useState(false);
  const menuItems = [
    { to: '/admin', label: 'Dashboard', icon: FaTachometerAlt, exact: true, module: 'dashboard' },
    { to: '/admin/pos', label: 'POS y Pedidos', icon: FaUtensils, module: 'pos_pedidos' },
    { to: '/admin/comandas', label: 'Comandas', icon: FaClipboardList, module: 'comandas' },
    { to: '/admin/reservas', label: 'Reservas', icon: RiReservedFill, module: 'reservas' },
    { to: '/admin/menu', label: 'Catálogo y Menú', icon: FaBookOpen, module: 'catalogo_menu' },
    { to: '/admin/inventario', label: 'Inventario y Almacén', icon: FaBoxes, module: 'inventario_almacen' },
    { to: '/admin/caja', label: 'Caja y Facturación', icon: FaCashRegister, module: 'caja_facturacion' },
    { to: '/admin/personal', label: 'Personal y Turnos', icon: FaUsers, module: 'usuarios_roles' },
    { to: '/admin/reportes', label: 'Reportes y Estadísticas', icon: FaChartLine, module: 'reportes_estadisticas' },
    { to: '/admin/reclamaciones', label: 'Libro de Reclamaciones', icon: FaClipboardList, module: 'libro_reclamaciones' },
    { to: '/admin/usuarios', label: 'Usuarios y Roles', icon: FaUserCog, module: 'usuarios_roles' },
  ];

  const initials = (user?.name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const cerrarSesion = async () => {
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.message);
    } finally {
      navigate('/login', { replace: true });
    }
  };

  const cambiarPuesto = async (role) => {
    setSwitchError('');
    try {
      const response = await switchRole(role.id);
      setPuestosAbiertos(false);
      navigate(homePathFor(response.user.active_role), { replace: true });
    } catch (error) {
      setSwitchError(error.message);
    }
  };

  return (
    <aside className="admin-sidebar">
      <div>
        <div className="admin-brand">
          <div className="mpp-logo-badge">
            <span>MPP</span>
          </div>

          <div>
            <div className="admin-brand-name">Mi Propiedad</div>
            <div className="admin-brand-caption">PANEL DE CONTROL</div>
          </div>
        </div>

        <ul className="admin-menu">
          {menuItems.filter((item) => can(item.module, 'view')).map((item) => {
            const Icon = item.icon;

            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) => (isActive ? 'active' : '')}
                >
                  <span className="admin-menu-icon" aria-hidden="true">
                    <Icon />
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="admin-sidebar-bottom">
        {logoutError && <p className="admin-logout-error" role="alert">{logoutError}</p>}
        <div className="admin-user-card">
          <span className="admin-user-avatar">{initials}</span>
          <span>
            <strong>{user?.name}</strong>
            <small>{user?.active_role?.name}</small>
          </span>
        </div>
        {user?.roles?.length > 1 && (
          <div className="admin-role-switch">
            <button
              type="button"
              className="admin-role-switch-button"
              aria-expanded={puestosAbiertos}
              onClick={() => setPuestosAbiertos((abierto) => !abierto)}
            >
              Cambiar de puesto
            </button>
            {puestosAbiertos && (
              <div className="admin-role-switch-list">
                {user.roles
                  .filter((role) => role.id !== user.active_role?.id)
                  .map((role) => (
                    <button
                      type="button"
                      key={role.id}
                      onClick={() => cambiarPuesto(role)}
                    >
                      {role.name}
                    </button>
                  ))}
              </div>
            )}
            {switchError && <p className="admin-logout-error" role="alert">{switchError}</p>}
          </div>
        )}
        <button type="button" className="admin-logout-button" onClick={cerrarSesion}>
          <span aria-hidden="true">↪</span>
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}