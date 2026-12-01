import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';

const AuthContext = createContext(null);
const TOKEN_KEY = 'mpp_auth_token';

const HOME_PATHS = {
  dashboard: '/admin',
  pos_pedidos: '/admin/pos',
  comandas: '/admin/comandas',
  reservas: '/admin/reservas',
  catalogo_menu: '/admin/menu',
  inventario_almacen: '/admin/inventario',
  caja_facturacion: '/admin/caja',
  reportes_estadisticas: '/admin/reportes',
  libro_reclamaciones: '/admin/reclamaciones',
  usuarios_roles: '/admin/usuarios',
};

export function homePathFor(role) {
  return HOME_PATHS[role?.home_screen] || '/admin';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState('');

  const clearLocalSession = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleExpiredSession = () => {
      clearLocalSession();
    };
    const refreshUser = async () => {
      try {
        const response = await apiRequest('/auth/me');
        if (!response.user.active_role && !response.requires_role_selection) {
          clearLocalSession();
          setSessionError('Tu puesto cambió. Inicia sesión para elegir un puesto disponible.');
          return;
        }
        setUser(response.user);
      } catch (error) {
        if (error.status === 401) clearLocalSession();
        setSessionError(error.message);
      }
    };
    window.addEventListener('mpp:auth-expired', handleExpiredSession);
    window.addEventListener('mpp:auth-refresh', refreshUser);
    return () => {
      window.removeEventListener('mpp:auth-expired', handleExpiredSession);
      window.removeEventListener('mpp:auth-refresh', refreshUser);
    };
  }, [clearLocalSession]);

  useEffect(() => {
    let active = true;
    if (!sessionStorage.getItem(TOKEN_KEY)) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    apiRequest('/auth/me')
      .then((response) => {
        if (!active) return;
        if (!response.user.active_role && !response.requires_role_selection) {
          clearLocalSession();
          setSessionError('Tu puesto cambió. Inicia sesión para elegir un puesto disponible.');
          return;
        }
        setUser(response.user);
      })
      .catch((error) => {
        if (!active) return;
        if (error.status === 401) clearLocalSession();
        setSessionError(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [clearLocalSession]);

  const login = useCallback(async (email, password) => {
    setSessionError('');
    const response = await apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    sessionStorage.setItem(TOKEN_KEY, response.token);
    setUser(response.user);
    return response;
  }, []);

  const selectRole = useCallback(async (roleId) => {
    const response = await apiRequest('/auth/select-role', {
      method: 'POST',
      body: JSON.stringify({ role_id: roleId }),
    });
    sessionStorage.setItem(TOKEN_KEY, response.token);
    setUser(response.user);
    return response;
  }, []);

  const switchRole = useCallback(async (roleId) => {
    const response = await apiRequest('/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ role_id: roleId }),
    });
    sessionStorage.setItem(TOKEN_KEY, response.token);
    setUser(response.user);
    return response;
  }, []);

  const changePassword = useCallback(async (currentPassword, password) => {
    const response = await apiRequest('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        password,
        password_confirmation: password,
      }),
    });
    setUser((currentUser) => currentUser
      ? { ...currentUser, must_change_password: false }
      : currentUser);
    return response;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch (error) {
      clearLocalSession();
      setSessionError(error.message);
      throw error;
    }
    clearLocalSession();
  }, [clearLocalSession]);

  const can = useCallback((module, action = 'view') => (
    Boolean(user?.active_role?.permissions?.[module]?.[action])
  ), [user]);

  const canSpecial = useCallback((permission) => (
    Boolean(user?.active_role?.special_permissions?.includes(permission))
  ), [user]);

  const value = useMemo(() => ({
    user,
    loading,
    sessionError,
    login,
    selectRole,
    switchRole,
    changePassword,
    logout,
    can,
    canSpecial,
    homePath: homePathFor(user?.active_role),
  }), [
    user,
    loading,
    sessionError,
    login,
    selectRole,
    switchRole,
    changePassword,
    logout,
    can,
    canSpecial,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de AuthProvider.');
  }
  return context;
}
