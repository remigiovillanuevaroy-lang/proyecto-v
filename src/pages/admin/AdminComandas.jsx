import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { useAuth } from '../../auth/AuthContext';
import { apiRequest } from '../../lib/api';
import '../../styles/Admin/AdminComandas.css';

const siguienteEstado = {
  Pendiente: 'En preparación',
  'En preparación': 'Listo',
  Listo: 'Entregado',
};

const claseEstado = {
  Pendiente: 'pendiente',
  'En preparación': 'en-preparacion',
  Listo: 'listo',
  Entregado: 'entregado',
};

const hora = (fecha) => {
  if (!fecha) return '';
  return new Date(fecha).toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function AdminComandas() {
  const { can, canSpecial } = useAuth();
  const [comandas, setComandas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [error, setError] = useState('');

  const cargarComandas = useCallback(async (mostrarCarga = false) => {
    if (mostrarCarga) setCargando(true);
    try {
      const resultado = await apiRequest('/comandas?estado=Abierta');
      setComandas(resultado);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarComandas(true);
    const intervalo = window.setInterval(() => cargarComandas(), 15000);
    return () => window.clearInterval(intervalo);
  }, [cargarComandas]);

  const cambiarEstado = async (comanda, item) => {
    const estado = siguienteEstado[item.estado];
    if (!estado) return;

    setActualizando(true);
    setError('');
    try {
      await apiRequest(`/comandas/${comanda.id}/items/${item.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      await cargarComandas();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setActualizando(false);
    }
  };

  const puedeCambiarEstado = (item) => {
    if (item.estado === 'Anulado') return false;
    if (item.estado === 'Listo') {
      return can('comandas', 'edit') || canSpecial('comanda.entregar');
    }
    return can('comandas', 'edit') || canSpecial('comanda.cambiar_estado');
  };

  return (
    <AdminLayout title="Comandas">
      <div className="admin-comandas">
        <header className="admin-comandas-heading">
          <div>
            <h2>Comandas activas</h2>
            <p>Los cambios se actualizan automáticamente cada 15 segundos.</p>
          </div>
          <button type="button" onClick={() => cargarComandas()} disabled={actualizando}>
            Actualizar
          </button>
        </header>

        {error && <p className="admin-comandas-error" role="alert">{error}</p>}
        {cargando ? (
          <p role="status" className="admin-comandas-empty">Cargando comandas...</p>
        ) : comandas.length === 0 ? (
          <p className="admin-comandas-empty">No hay comandas activas.</p>
        ) : (
          <div className="admin-comandas-grid">
            {comandas.map((comanda) => {
              const itemsActivos = comanda.items.filter((item) => !item.anulado_at);
              return (
                <article className="admin-comanda-card" key={comanda.id}>
                  <header>
                    <div>
                      <strong>{comanda.numero}</strong>
                      <span>
                        Mesa {comanda.mesa?.numero || '—'}
                        {comanda.creator ? ` · ${comanda.creator.name}` : ''}
                      </span>
                    </div>
                    <time>{hora(comanda.created_at)}</time>
                  </header>

                  <ul>
                    {itemsActivos.map((item) => (
                      <li key={item.id}>
                        <div className="admin-comanda-item">
                          <strong>{item.cantidad} × {item.nombre}</strong>
                          <span className={`admin-comanda-status status-${claseEstado[item.estado] || 'pendiente'}`}>
                            {item.estado}
                          </span>
                        </div>
                        {puedeCambiarEstado(item) && (
                          <button
                            type="button"
                            onClick={() => cambiarEstado(comanda, item)}
                            disabled={actualizando}
                          >
                            Marcar {siguienteEstado[item.estado]}
                          </button>
                        )}
                      </li>
                    ))}
                    {itemsActivos.length === 0 && (
                      <li className="admin-comanda-empty-item">Todos los productos fueron anulados.</li>
                    )}
                  </ul>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
