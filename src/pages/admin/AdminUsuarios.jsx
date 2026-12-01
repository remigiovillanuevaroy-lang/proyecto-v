import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { useAuth } from '../../auth/AuthContext';
import { apiRequest } from '../../lib/api';
import '../../styles/Admin/AdminUsuarios.css';

const MODULE_LABELS = {
  dashboard: 'Dashboard',
  pos_pedidos: 'POS y Pedidos',
  comandas: 'Comandas',
  reservas: 'Reservas',
  catalogo_menu: 'Catálogo y Menú',
  inventario_almacen: 'Inventario y Almacén',
  caja_facturacion: 'Caja y Facturación',
  reportes_estadisticas: 'Reportes y Estadísticas',
  libro_reclamaciones: 'Libro de Reclamaciones',
  usuarios_roles: 'Usuarios y Roles',
};

const ACTION_LABELS = {
  view: 'Ver',
  create: 'Crear',
  edit: 'Editar',
  delete: 'Eliminar',
  own_only: 'Solo lo propio',
};

const SPECIAL_LABELS = {
  'caja.cobrar': 'Cobrar',
  'caja.emitir_comprobante': 'Emitir comprobantes',
  'caja.abrir_cerrar': 'Abrir y cerrar caja',
  'comanda.anular_enviado': 'Anular producto enviado',
  'comprobante.anular': 'Solicitar anulación de comprobante',
  'catalogo.marcar_agotado.platos': 'Marcar platos agotados',
  'catalogo.marcar_agotado.bebidas': 'Marcar bebidas agotadas',
  'comanda.cambiar_estado': 'Cambiar estado de comanda',
  'comanda.entregar': 'Marcar comanda entregada',
  'inventario.registrar_consumo_cocina': 'Registrar consumo de cocina',
  'inventario.ver_stock_bebidas': 'Ver stock de bebidas',
  'usuarios.gestionar': 'Gestionar usuarios operativos',
  'usuarios.gestionar_administradores': 'Gestionar administradores',
  'roles.gestionar': 'Gestionar roles',
  'mesas.gestionar': 'Gestionar mesas',
};

const emptyRole = (modules) => ({
  name: '',
  description: '',
  icon: 'user',
  color: '#c59d5f',
  home_screen: '',
  permissions: Object.fromEntries(modules.map((module) => [module, {
    view: false,
    create: false,
    edit: false,
    delete: false,
    own_only: false,
  }])),
  special_permissions: [],
});

const formatLastLogin = (value) => (
  value ? new Date(value).toLocaleString('es-PE') : 'Nunca ingresó'
);

export default function AdminUsuarios() {
  const { user: currentUser } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [search, setSearch] = useState('');
  const [userModal, setUserModal] = useState(null);
  const [userForm, setUserForm] = useState({ name: '', email: '', role_ids: [] });
  const [roleModal, setRoleModal] = useState(null);
  const [roleForm, setRoleForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [temporaryPassword, setTemporaryPassword] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      setData(await apiRequest('/access-management'));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const roles = data?.roles || [];
  const users = data?.users || [];
  const selectedRole = roles.find((role) => role.id === selectedRoleId) || null;
  const visibleUsers = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('es');
    return users.filter((employee) => {
      const matchesRole = !selectedRole
        || employee.roles.some((role) => role.id === selectedRole.id);
      const matchesSearch = !normalizedSearch
        || employee.name.toLocaleLowerCase('es').includes(normalizedSearch)
        || employee.email.toLocaleLowerCase('es').includes(normalizedSearch);
      return matchesRole && matchesSearch;
    });
  }, [users, selectedRole, search]);

  const openNewUser = (roleId = selectedRoleId) => {
    setUserForm({
      name: '',
      email: '',
      role_ids: roleId ? [roleId] : [],
    });
    setUserModal({ mode: 'create', user: null });
  };

  const openUser = (mode, employee) => {
    setUserForm({
      name: employee.name,
      email: employee.email,
      role_ids: employee.roles.map((role) => role.id),
    });
    setUserModal({ mode, user: employee });
  };

  const closeUserModal = () => setUserModal(null);

  const saveUser = async (event) => {
    event.preventDefault();
    if (!userModal) return;
    setSaving(true);
    setError('');
    try {
      if (userModal.mode === 'create') {
        const response = await apiRequest('/access-management/users', {
          method: 'POST',
          body: JSON.stringify(userForm),
        });
        setTemporaryPassword(response.temporary_password);
      } else if (userModal.mode === 'edit') {
        await apiRequest(`/access-management/users/${userModal.user.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: userForm.name, email: userForm.email }),
        });
      } else {
        await apiRequest(`/access-management/users/${userModal.user.id}/roles`, {
          method: 'PUT',
          body: JSON.stringify({ role_ids: userForm.role_ids }),
        });
      }
      closeUserModal();
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const changeUserStatus = async (employee) => {
    const active = !employee.active;
    if (!active && !window.confirm(`¿Quitar el acceso a ${employee.name}? No podrá ingresar al sistema`)) {
      return;
    }
    setError('');
    try {
      await apiRequest(`/access-management/users/${employee.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      });
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const resetPassword = async (employee) => {
    if (!window.confirm(`¿Restablecer la contraseña de ${employee.name}?`)) return;
    setError('');
    try {
      const response = await apiRequest(`/access-management/users/${employee.id}/reset-password`, {
        method: 'POST',
      });
      setTemporaryPassword(response.temporary_password);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const openNewRole = () => {
    setRoleForm(emptyRole(data.modules));
    setRoleModal({ mode: 'create', role: null });
  };

  const openRoleEditor = (role) => {
    setRoleForm({
      name: role.name,
      description: role.description || '',
      icon: role.icon || 'user',
      color: role.color || '#c59d5f',
      home_screen: role.home_screen,
      permissions: Object.fromEntries(data.modules.map((module) => [module, {
        view: Boolean(role.permissions[module]?.view),
        create: Boolean(role.permissions[module]?.create),
        edit: Boolean(role.permissions[module]?.edit),
        delete: Boolean(role.permissions[module]?.delete),
        own_only: Boolean(role.permissions[module]?.own_only),
      }])),
      special_permissions: [...role.special_permissions],
    });
    setRoleModal({ mode: 'edit', role });
  };

  const toggleModulePermission = (module, action) => {
    setRoleForm((current) => {
      const permissions = {
        ...current.permissions,
        [module]: {
          ...current.permissions[module],
          [action]: !current.permissions[module][action],
        },
      };
      let homeScreen = current.home_screen;
      if (action === 'view' && permissions[module].view && !homeScreen) {
        homeScreen = module;
      } else if (action === 'view' && !permissions[module].view && homeScreen === module) {
        homeScreen = data.modules.find((candidate) => permissions[candidate].view) || '';
      }
      return { ...current, permissions, home_screen: homeScreen };
    });
  };

  const toggleSpecialPermission = (permission) => {
    setRoleForm((current) => ({
      ...current,
      special_permissions: current.special_permissions.includes(permission)
        ? current.special_permissions.filter((entry) => entry !== permission)
        : [...current.special_permissions, permission],
    }));
  };

  const saveRole = async (event) => {
    event.preventDefault();
    if (!roleModal) return;
    setSaving(true);
    setError('');
    try {
      const isEditing = roleModal.mode === 'edit';
      await apiRequest(
        isEditing
          ? `/access-management/roles/${roleModal.role.id}`
          : '/access-management/roles',
        {
          method: isEditing ? 'PUT' : 'POST',
          body: JSON.stringify(roleForm),
        }
      );
      setRoleModal(null);
      setRoleForm(null);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const deleteRole = async (role) => {
    if (!window.confirm(`¿Eliminar el rol ${role.name}? Esta acción no se puede deshacer.`)) return;
    setError('');
    try {
      await apiRequest(`/access-management/roles/${role.id}`, { method: 'DELETE' });
      setSelectedRoleId(null);
      await loadData();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const roleHasVisibleHome = roleForm?.home_screen
    && Boolean(roleForm.permissions[roleForm.home_screen]?.view);
  const canManageOwnRoles = Boolean(data?.can_manage_roles);

  return (
    <AdminLayout title="Usuarios y Roles">
      {error && <p className="access-management-error" role="alert">{error}</p>}

      {temporaryPassword && (
        <div className="temporary-password-notice" role="status">
          <div>
            <strong>Contraseña temporal (muéstrala de forma segura)</strong>
            <code>{temporaryPassword}</code>
            <small>El usuario deberá cambiarla al iniciar sesión.</small>
          </div>
          <button type="button" onClick={() => setTemporaryPassword('')} aria-label="Ocultar contraseña temporal">
            Ocultar
          </button>
        </div>
      )}

      <div className="access-summary-grid">
        <article className="access-summary-card">
          <span>Usuarios activos</span>
          <strong>{data?.summary.active_users ?? '—'}</strong>
        </article>
        <article className="access-summary-card">
          <span>Roles definidos</span>
          <strong>{data?.summary.role_count ?? '—'}</strong>
        </article>
        <article className="access-summary-card">
          <span>Usuarios desactivados</span>
          <strong>{data?.summary.inactive_users ?? '—'}</strong>
        </article>
      </div>

      <div className="access-management-toolbar">
        <button
          type="button"
          className="access-secondary-button"
          onClick={() => {
            setSelectedRoleId(null);
            setShowAllUsers(true);
          }}
        >
          Ver todos
        </button>
        <label>
          <span className="sr-only">Buscar por nombre o correo</span>
          <input
            type="search"
            placeholder="Buscar por nombre o correo"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              if (event.target.value) {
                setSelectedRoleId(null);
                setShowAllUsers(true);
              }
            }}
          />
        </label>
        {showAllUsers && (
          <button type="button" className="access-primary-button" onClick={() => openNewUser(null)}>
            + Agregar usuario
          </button>
        )}
      </div>

      {loading && !data ? (
        <p role="status" className="access-empty">Cargando usuarios y roles...</p>
      ) : selectedRole ? (
        <section className="access-role-detail">
          <header className="access-role-detail-heading">
            <button type="button" className="access-back-button" onClick={() => setSelectedRoleId(null)}>
              ← Volver a roles
            </button>
            <div className="access-role-title">
              <span className="access-role-icon" style={{ color: selectedRole.color || '#c59d5f' }}>
                {selectedRole.icon || '•'}
              </span>
              <div>
                <h2>{selectedRole.name}</h2>
                <p>{selectedRole.description || 'Sin descripción.'}</p>
              </div>
            </div>
            <div className="access-role-actions">
              {canManageOwnRoles && !selectedRole.is_system && (
                <>
                  <button type="button" className="access-secondary-button" onClick={() => openRoleEditor(selectedRole)}>
                    Editar rol
                  </button>
                  {selectedRole.users_count === 0 && (
                    <button type="button" className="access-danger-button" onClick={() => deleteRole(selectedRole)}>
                      Eliminar rol
                    </button>
                  )}
                </>
              )}
              <button type="button" className="access-primary-button" onClick={() => openNewUser(selectedRole.id)}>
                + Agregar usuario
              </button>
            </div>
          </header>

          <div className="access-role-summary">
            <strong>Lo que puede hacer</strong>
            <div className="access-permission-chips">
              {selectedRole.permissions && Object.entries(selectedRole.permissions)
              .filter(([, permission]) => Object.values(permission).some(Boolean))
              .map(([module, permission]) => (
                <span key={module}>
                  {Object.entries(ACTION_LABELS)
                    .filter(([action]) => permission[action])
                    .map(([, label]) => label)
                    .join(', ')} · {MODULE_LABELS[module] || module}
                </span>
                ))}
              {selectedRole.special_permissions.map((permission) => (
                <span key={permission}>{SPECIAL_LABELS[permission] || permission}</span>
              ))}
              {!Object.values(selectedRole.permissions || {}).some((permission) => permission.view)
                && selectedRole.special_permissions.length === 0 && <span>Sin permisos asignados</span>}
            </div>
          </div>

          <UserTable
            users={visibleUsers}
            currentUserId={currentUser?.id}
            onEdit={(employee) => openUser('edit', employee)}
            onRoles={(employee) => openUser('roles', employee)}
            onReset={resetPassword}
            onStatus={changeUserStatus}
          />
        </section>
      ) : (
        <>
          {!showAllUsers && !search && (
            <section aria-label="Roles del personal">
              <div className="access-section-title">
                <div>
                  <h2>Roles del personal</h2>
                  <p>Selecciona un puesto para ver a las personas asignadas.</p>
                </div>
              </div>
              <div className="access-role-grid">
                {roles.map((role) => (
                  <button
                    type="button"
                    className="access-role-card"
                    key={role.id}
                    onClick={() => {
                      setSelectedRoleId(role.id);
                      setShowAllUsers(false);
                    }}
                  >
                    <span className="access-role-icon" style={{ color: role.color || '#c59d5f' }}>
                      {role.icon || '•'}
                    </span>
                    <strong>{role.name}</strong>
                    <span>{role.description || 'Sin descripción.'}</span>
                    <small>{role.users_count} {role.users_count === 1 ? 'persona' : 'personas'}</small>
                  </button>
                ))}
                {canManageOwnRoles && (
                  <button type="button" className="access-role-card access-add-role" onClick={openNewRole}>
                    <strong>+ Agregar rol</strong>
                    <span>Define un puesto con permisos propios.</span>
                  </button>
                )}
              </div>
            </section>
          )}
          {(showAllUsers || Boolean(search)) && (
            <section className="access-user-list">
              <div className="access-section-title">
                <div>
                  <h2>{search ? 'Resultados de búsqueda' : 'Todos los usuarios'}</h2>
                  <p>{visibleUsers.length} personas</p>
                </div>
              </div>
              <UserTable
                users={visibleUsers}
                currentUserId={currentUser?.id}
                onEdit={(employee) => openUser('edit', employee)}
                onRoles={(employee) => openUser('roles', employee)}
                onReset={resetPassword}
                onStatus={changeUserStatus}
              />
            </section>
          )}
        </>
      )}

      {loading && data && <p role="status" className="access-refreshing">Actualizando información...</p>}

      {userModal && (
        <div className="access-modal-backdrop">
          <section className="access-modal" role="dialog" aria-modal="true" aria-labelledby="access-user-modal-title">
            <header>
              <h2 id="access-user-modal-title">
                {userModal.mode === 'create'
                  ? 'Agregar usuario'
                  : userModal.mode === 'edit'
                    ? 'Editar usuario'
                    : `Roles de ${userModal.user.name}`}
              </h2>
              <button type="button" onClick={closeUserModal} aria-label="Cerrar">×</button>
            </header>
            <form onSubmit={saveUser}>
              {userModal.mode !== 'roles' ? (
                <>
                  <label>
                    Nombre
                    <input
                      value={userForm.name}
                      onChange={(event) => setUserForm({ ...userForm, name: event.target.value })}
                      maxLength={255}
                      required
                    />
                  </label>
                  <label>
                    Correo
                    <input
                      type="email"
                      value={userForm.email}
                      onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
                      maxLength={255}
                      required
                    />
                  </label>
                </>
              ) : null}
              {userModal.mode !== 'edit' && (
                <fieldset className="access-checkbox-list">
                  <legend>Roles asignados</legend>
                  {roles.map((role) => (
                    <label key={role.id}>
                      <input
                        type="checkbox"
                        checked={userForm.role_ids.includes(role.id)}
                        onChange={() => setUserForm((current) => ({
                          ...current,
                          role_ids: current.role_ids.includes(role.id)
                            ? current.role_ids.filter((id) => id !== role.id)
                            : [...current.role_ids, role.id],
                        }))}
                      />
                      {role.name}
                    </label>
                  ))}
                </fieldset>
              )}
              <footer>
                <button type="button" className="access-secondary-button" onClick={closeUserModal}>
                  Cancelar
                </button>
                <button type="submit" className="access-primary-button" disabled={saving}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {roleModal && roleForm && data && (
        <div className="access-modal-backdrop">
          <section className="access-modal access-role-editor" role="dialog" aria-modal="true" aria-labelledby="access-role-modal-title">
            <header>
              <h2 id="access-role-modal-title">{roleModal.mode === 'create' ? 'Crear rol' : `Editar ${roleModal.role.name}`}</h2>
              <button type="button" onClick={() => setRoleModal(null)} aria-label="Cerrar">×</button>
            </header>
            <form onSubmit={saveRole}>
              <div className="access-role-form-grid">
                <label>Nombre*
                  <input value={roleForm.name} onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })} maxLength={80} required />
                </label>
                <label>Icono
                  <input value={roleForm.icon} onChange={(event) => setRoleForm({ ...roleForm, icon: event.target.value })} maxLength={60} />
                </label>
                <label>Descripción
                  <input value={roleForm.description} onChange={(event) => setRoleForm({ ...roleForm, description: event.target.value })} maxLength={255} />
                </label>
                <label>Color
                  <input type="color" value={roleForm.color} onChange={(event) => setRoleForm({ ...roleForm, color: event.target.value })} />
                </label>
                <label>Pantalla de inicio
                  <select
                    value={roleForm.home_screen}
                    onChange={(event) => setRoleForm({ ...roleForm, home_screen: event.target.value })}
                    required
                  >
                    <option value="" disabled>Elige un módulo visible</option>
                    {data.modules.filter((module) => roleForm.permissions[module].view).map((module) => (
                      <option key={module} value={module}>{MODULE_LABELS[module] || module}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="access-permissions-table-wrap">
                <table className="access-permissions-table">
                  <thead>
                    <tr><th>Módulo</th>{Object.entries(ACTION_LABELS).map(([key, label]) => <th key={key}>{label}</th>)}</tr>
                  </thead>
                  <tbody>
                    {data.modules.map((module) => (
                      <tr key={module}>
                        <th>{MODULE_LABELS[module] || module}</th>
                        {Object.keys(ACTION_LABELS).map((action) => (
                          <td key={action}>
                            <input
                              type="checkbox"
                              aria-label={`${ACTION_LABELS[action]}: ${MODULE_LABELS[module]}`}
                              checked={roleForm.permissions[module][action]}
                              onChange={() => toggleModulePermission(module, action)}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <fieldset className="access-checkbox-list access-special-list">
                <legend>Permisos especiales</legend>
                {data.special_permissions.map((permission) => (
                  <label key={permission}>
                    <input
                      type="checkbox"
                      checked={roleForm.special_permissions.includes(permission)}
                      onChange={() => toggleSpecialPermission(permission)}
                    />
                    {SPECIAL_LABELS[permission] || permission}
                  </label>
                ))}
              </fieldset>
              <footer>
                <button type="button" className="access-secondary-button" onClick={() => setRoleModal(null)}>
                  Cancelar
                </button>
                <button type="submit" className="access-primary-button" disabled={saving || !roleHasVisibleHome}>
                  {saving ? 'Guardando...' : 'Guardar rol'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </AdminLayout>
  );
}

function UserTable({ users, currentUserId, onEdit, onRoles, onReset, onStatus }) {
  return (
    <div className="access-table-wrap">
      <table className="mpp-table access-users-table">
        <thead>
          <tr>
            <th>Usuario</th>
            <th>Correo</th>
            <th>Rol(es)</th>
            <th>Estado</th>
            <th>Último ingreso</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {users.map((employee) => (
            <tr key={employee.id}>
              <td><strong>{employee.name}</strong></td>
              <td><code>{employee.email}</code></td>
              <td>{employee.roles.map((role) => role.name).join(', ')}</td>
              <td>
                <span className={employee.active ? 'access-state-active' : 'access-state-inactive'}>
                  {employee.active ? 'Activo' : 'Desactivado'}
                </span>
              </td>
              <td>{formatLastLogin(employee.last_login_at)}</td>
              <td>
                <div className="access-user-actions">
                  <button type="button" onClick={() => onEdit(employee)}>Editar</button>
                  <button
                    type="button"
                    onClick={() => onRoles(employee)}
                    disabled={employee.id === currentUserId}
                  >
                    Cambiar roles
                  </button>
                  <button
                    type="button"
                    onClick={() => onReset(employee)}
                    disabled={employee.id === currentUserId}
                  >
                    Restablecer contraseña
                  </button>
                  <button
                    type="button"
                    className={employee.active ? 'access-action-danger' : ''}
                    onClick={() => onStatus(employee)}
                    disabled={employee.id === currentUserId}
                  >
                    {employee.active ? 'Quitar acceso' : 'Reactivar'}
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {users.length === 0 && (
            <tr><td colSpan="6" className="access-no-users">No hay usuarios para mostrar.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
