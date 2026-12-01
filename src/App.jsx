import React, { lazy, Suspense, useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useNavigate
} from 'react-router-dom';

import './styles/style.css';
import { iniciarEscuchaReservas } from './listeners/reservasListener';
import { AuthProvider, useAuth } from './auth/AuthContext';

// Páginas públicas
const Inicio = lazy(() => import('./pages/Inicio'));
const Nosotros = lazy(() => import('./pages/Nosotros'));
const Carta = lazy(() => import('./pages/Carta'));
const Reservas = lazy(() => import('./pages/Reservas'));
const Galeria = lazy(() => import('./pages/Galeria'));
const Ubicacion = lazy(() => import('./pages/Ubicacion'));
const Reclamaciones = lazy(() => import('./pages/Reclamaciones'));
const Login = lazy(() => import('./pages/Login'));

// Páginas administrativas
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminPOS = lazy(() => import('./pages/admin/AdminPOS'));
const AdminComandas = lazy(() => import('./pages/admin/AdminComandas'));
const AdminMenu = lazy(() => import('./pages/admin/AdminMenu'));
const AdminInventario = lazy(() => import('./pages/admin/AdminInventario'));
const AdminCaja = lazy(() => import('./pages/admin/AdminCaja'));
const AdminPersonal = lazy(() => import('./pages/admin/AdminPersonal'));
const AdminReportes = lazy(() => import('./pages/admin/AdminReportes'));
const AdminReclamaciones = lazy(() => import('./pages/admin/AdminReclamaciones'));
const AdminUsuarios = lazy(() => import('./pages/admin/AdminUsuarios'));
const AdminReservas = lazy(() => import('./pages/admin/AdminReservas'));

function AccesoDenegado() {
  const { homePath } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="admin-access-denied">
      <section>
        <h1>No tienes acceso a esta sección</h1>
        <button type="button" className="login-btn-submit" onClick={() => navigate(homePath)}>
          Volver a mi inicio
        </button>
      </section>
    </div>
  );
}

function AdminRoute({ children, module }) {
  const { user, loading, can } = useAuth();
  const allowed = can(module, 'view');

  useEffect(() => {
    if (!user?.active_role || !allowed) {
      return;
    }

    const detenerEscucha = iniciarEscuchaReservas();

    return detenerEscucha;
  }, [user?.active_role, allowed]);

  if (loading) return <CargandoPagina />;
  if (!user?.active_role) return <Navigate to="/login" replace />;
  if (user.must_change_password) return <Navigate to="/login" replace />;
  if (!allowed) return <AccesoDenegado />;
  return children;
}

function CargandoPagina() {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        background: 'var(--bg-main)',
        color: '#d4af37',
        fontFamily: 'Plus Jakarta Sans, sans-serif'
      }}
    >
      Cargando página...
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <Suspense fallback={<CargandoPagina />}>
          <Routes>
          {/* Páginas públicas */}
          <Route path="/" element={<Inicio />} />
          <Route path="/nosotros" element={<Nosotros />} />
          <Route path="/carta" element={<Carta />} />
          <Route path="/reservas" element={<Reservas />} />
          <Route path="/galeria" element={<Galeria />} />
          <Route path="/ubicacion" element={<Ubicacion />} />
          <Route path="/reclamaciones" element={<Reclamaciones />} />
          <Route path="/login" element={<Login />} />

          {/* Páginas administrativas protegidas */}
          <Route
            path="/admin"
            element={
              <AdminRoute module="dashboard">
                <AdminDashboard />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/pos"
            element={
              <AdminRoute module="pos_pedidos">
                <AdminPOS />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/comandas"
            element={
              <AdminRoute module="comandas">
                <AdminComandas />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/reservas"
            element={
              <AdminRoute module="reservas">
                <AdminReservas />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/menu"
            element={
              <AdminRoute module="catalogo_menu">
                <AdminMenu />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/inventario"
            element={
              <AdminRoute module="inventario_almacen">
                <AdminInventario />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/caja"
            element={
              <AdminRoute module="caja_facturacion">
                <AdminCaja />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/personal"
            element={
              <AdminRoute module="usuarios_roles">
                <AdminPersonal />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/reportes"
            element={
              <AdminRoute module="reportes_estadisticas">
                <AdminReportes />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/reclamaciones"
            element={
              <AdminRoute module="libro_reclamaciones">
                <AdminReclamaciones />
              </AdminRoute>
            }
          />
          <Route
            path="/admin/usuarios"
            element={
              <AdminRoute module="usuarios_roles">
                <AdminUsuarios />
              </AdminRoute>
            }
          />

          {/* Ruta no encontrada */}
          <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </Router>
  );
}
