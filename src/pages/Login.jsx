import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { homePathFor, useAuth } from '../auth/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const {
    user,
    loading,
    sessionError,
    login,
    selectRole,
    changePassword,
  } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user?.active_role && !user.must_change_password) {
      navigate(homePathFor(user.active_role), { replace: true });
    }
  }, [loading, user, navigate]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const response = await login(email.trim(), password);
      setCurrentPassword(password);
      setPassword('');
      if (response.user.active_role && !response.user.must_change_password) {
        navigate(homePathFor(response.user.active_role), { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectRole = async (role) => {
    setError('');
    setSubmitting(true);

    try {
      const response = await selectRole(role.id);
      if (!response.user.must_change_password) {
        navigate(homePathFor(response.user.active_role), { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (event) => {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas nuevas no coinciden.');
      return;
    }

    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (user?.active_role) {
        navigate(homePathFor(user.active_role), { replace: true });
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  const mustChangePassword = Boolean(user?.must_change_password);
  const choosingRole = Boolean(user && !user.active_role && !mustChangePassword);

  return (
    <div className="login-page-container">
      <Link to="/" className="login-back-link">
        ← Volver a la web
      </Link>

      <div className="login-card">
        <div className="login-user-icon-circle" aria-hidden="true">
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </div>

        <h2 className="login-title">
          {mustChangePassword
            ? 'Cambia tu contraseña'
            : choosingRole
              ? '¿Con qué puesto ingresas hoy?'
              : 'Panel de Administración'}
        </h2>
        <p className="login-subtitle">Mi Propiedad Privada</p>

        {loading ? (
          <p role="status">Comprobando sesión...</p>
        ) : mustChangePassword ? (
          <form onSubmit={handleChangePassword} className="login-form">
            <p className="login-instruction">Por seguridad, actualiza tu contraseña temporal para continuar.</p>
            <div className="login-form-group">
              <label className="login-label" htmlFor="current-password">Contraseña actual</label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                className="login-input login-input-plain"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
            </div>
            <div className="login-form-group">
              <label className="login-label" htmlFor="new-password">Nueva contraseña</label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                className="login-input login-input-plain"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={10}
                required
              />
            </div>
            <div className="login-form-group">
              <label className="login-label" htmlFor="confirm-password">Confirma la nueva contraseña</label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                className="login-input login-input-plain"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={10}
                required
              />
            </div>
            {(error || sessionError) && (
              <p className="login-error" role="alert">{error || sessionError}</p>
            )}
            <button type="submit" className="login-btn-submit" disabled={submitting}>
              {submitting ? 'Guardando...' : 'Actualizar contraseña'}
            </button>
          </form>
        ) : choosingRole ? (
          <div className="login-role-selection">
            <p className="login-instruction">Elige uno de los puestos asignados a tu usuario.</p>
            <div className="login-role-list">
              {user.roles.map((role) => (
                <button
                  type="button"
                  className="login-role-option"
                  key={role.id}
                  onClick={() => handleSelectRole(role)}
                  disabled={submitting}
                >
                  <span className="login-role-icon" style={{ color: role.color || 'var(--gold-secondary)' }}>
                    {role.name.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{role.name}</strong>
                    <small>{role.description}</small>
                  </span>
                </button>
              ))}
            </div>
            {(error || sessionError) && (
              <p className="login-error" role="alert">{error || sessionError}</p>
            )}
          </div>
        ) : (
          <form onSubmit={handleLogin} className="login-form">
            <div className="login-form-group">
              <label className="login-label" htmlFor="login-email">Correo</label>
              <div className="login-input-wrapper">
                <span className="login-input-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3 7 9 6 9-6" />
                  </svg>
                </span>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="tu@email.com"
                  className="login-input"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="login-form-group">
              <label className="login-label" htmlFor="login-password">Contraseña</label>
              <div className="login-input-wrapper">
                <span className="login-input-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#71717a" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="login-input"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </div>
            </div>

            {(error || sessionError) && (
              <p className="login-error" role="alert">{error || sessionError}</p>
            )}

            <button type="submit" className="login-btn-submit" disabled={submitting}>
              {submitting ? 'Ingresando...' : 'Ingresar'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
