import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';

const money = (value) => Number(value || 0).toFixed(2);

export default function AdminInventario() {
  const { can, canSpecial } = useAuth();
  const canRegisterConsumption = can('inventario_almacen', 'create')
    && canSpecial('inventario.registrar_consumo_cocina');
  const canManageStock = can('inventario_almacen', 'edit');
  const [insumos, setInsumos] = useState([]);
  const [movimiento, setMovimiento] = useState({
    insumoId: '',
    tipo: canManageStock ? 'Entrada' : 'Salida',
    cantidad: '',
  });
  const [nuevoInsumo, setNuevoInsumo] = useState({
    nombre: '',
    categoria: 'cocina',
    cantidad: '',
    unidad: '',
    minimo: '',
    costo_unitario: '',
  });
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const cargarInsumos = useCallback(async () => {
    try {
      const datos = await apiRequest('/insumos');
      setInsumos(datos);
      setMovimiento((actual) => ({
        ...actual,
        insumoId: datos.some((item) => String(item.id) === actual.insumoId)
          ? actual.insumoId
          : String(datos[0]?.id || ''),
      }));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarInsumos();
  }, [cargarInsumos]);

  const stockValue = useMemo(
    () => insumos.reduce((total, item) => total + Number(item.cantidad) * Number(item.costo_unitario), 0),
    [insumos]
  );
  const criticos = insumos.filter((item) => Number(item.cantidad) <= Number(item.minimo)).length;

  const aplicarMovimiento = async (event) => {
    event.preventDefault();
    setGuardando(true);
    setError('');
    try {
      await apiRequest(`/insumos/${movimiento.insumoId}/movimientos`, {
        method: 'POST',
        body: JSON.stringify({
          tipo: movimiento.tipo,
          cantidad: Number(movimiento.cantidad),
        }),
      });
      setMovimiento((actual) => ({ ...actual, cantidad: '' }));
      await cargarInsumos();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  const guardarCategoria = async (item, categoria) => {
    setError('');
    try {
      await apiRequest(`/insumos/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ categoria }),
      });
      await cargarInsumos();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const registrarInsumo = async (event) => {
    event.preventDefault();
    setGuardando(true);
    setError('');
    try {
      await apiRequest('/insumos', {
        method: 'POST',
        body: JSON.stringify({
          ...nuevoInsumo,
          cantidad: Number(nuevoInsumo.cantidad),
          minimo: Number(nuevoInsumo.minimo),
          costo_unitario: Number(nuevoInsumo.costo_unitario),
        }),
      });
      setNuevoInsumo({
        nombre: '',
        categoria: 'cocina',
        cantidad: '',
        unidad: '',
        minimo: '',
        costo_unitario: '',
      });
      await cargarInsumos();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <AdminLayout title="Inventario y Almacén">
      {error && <p role="alert" style={{ color: '#f56565' }}>{error}</p>}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Valor Total en Stock</div>
          <div className="kpi-value" style={{ color: 'var(--gold-secondary)' }}>S/ {money(stockValue)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Calculado con costo unitario registrado</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Insumos Registrados</div>
          <div className="kpi-value">{insumos.length}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Stock activo en base de datos</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Insumos en Stock Bajo</div>
          <div className="kpi-value" style={{ color: criticos ? '#f56565' : '#48bb78' }}>{criticos}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Stock actual igual o menor al mínimo</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Movimientos</div>
          <div className="kpi-value">—</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>El historial se registra por insumo</small>
        </div>
      </div>

      {canManageStock && (
        <form
          onSubmit={registrarInsumo}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 10,
            marginBottom: 20,
            padding: 16,
            border: '1px solid var(--border-dark)',
            borderRadius: 6,
            background: 'var(--bg-card)',
          }}
        >
          <input
            className="form-control-dark"
            aria-label="Nombre del insumo"
            placeholder="Nombre del insumo"
            value={nuevoInsumo.nombre}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, nombre: event.target.value })}
            required
          />
          <select
            className="form-control-dark"
            aria-label="Categoría del insumo"
            value={nuevoInsumo.categoria}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, categoria: event.target.value })}
          >
            <option value="cocina">Cocina</option>
            <option value="bebidas">Bebidas</option>
          </select>
          <input
            className="form-control-dark"
            aria-label="Unidad del insumo"
            placeholder="Unidad"
            value={nuevoInsumo.unidad}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, unidad: event.target.value })}
            required
          />
          <input
            className="form-control-dark"
            aria-label="Stock inicial"
            type="number"
            min="0"
            step="0.01"
            placeholder="Stock inicial"
            value={nuevoInsumo.cantidad}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, cantidad: event.target.value })}
          />
          <input
            className="form-control-dark"
            aria-label="Stock mínimo"
            type="number"
            min="0"
            step="0.01"
            placeholder="Stock mínimo"
            value={nuevoInsumo.minimo}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, minimo: event.target.value })}
          />
          <input
            className="form-control-dark"
            aria-label="Costo unitario"
            type="number"
            min="0"
            step="0.01"
            placeholder="Costo unitario"
            value={nuevoInsumo.costo_unitario}
            onChange={(event) => setNuevoInsumo({ ...nuevoInsumo, costo_unitario: event.target.value })}
          />
          <button type="submit" className="btn-gold" disabled={guardando}>
            Agregar insumo
          </button>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
        <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '6px', overflow: 'hidden' }}>
          <table className="mpp-table">
            <thead>
              <tr><th>Insumo</th><th>Categoría</th><th>Stock Actual</th><th>Stock Mínimo</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5">Cargando inventario...</td></tr>
              ) : insumos.length === 0 ? (
                <tr><td colSpan="5" style={{ textAlign: 'center' }}>No hay insumos registrados.</td></tr>
              ) : insumos.map((item) => {
                const cantidad = Number(item.cantidad);
                const minimo = Number(item.minimo);
                const estado = cantidad <= minimo / 2 ? 'Crítico' : cantidad <= minimo ? 'Bajo' : 'Óptimo';
                const color = estado === 'Óptimo' ? '#48bb78' : estado === 'Bajo' ? '#ed8936' : '#f56565';
                return (
                  <tr key={item.id}>
                    <td><strong>{item.nombre}</strong></td>
                    <td>
                      {canManageStock ? (
                        <select
                          className="form-control-dark"
                          aria-label={`Categoría de ${item.nombre}`}
                          value={item.categoria || 'cocina'}
                          onChange={(event) => guardarCategoria(item, event.target.value)}
                        >
                          <option value="cocina">Cocina</option>
                          <option value="bebidas">Bebidas</option>
                        </select>
                      ) : item.categoria === 'bebidas' ? 'Bebidas' : 'Cocina'}
                    </td>
                    <td>{cantidad} {item.unidad}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{minimo} {item.unidad}</td>
                    <td>
                      <span style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '11px', background: `${color}26`, color }}>
                        {estado}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {canRegisterConsumption && <div style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-gold)',
          borderRadius: '6px',
          padding: '20px',
          height: 'fit-content',
        }}>
          <h4 style={{ margin: '0 0 16px', color: '#fff', fontSize: '16px' }}>
            {canManageStock ? 'Registro de Entrada / Salida' : 'Registrar consumo de cocina'}
          </h4>
          <form onSubmit={aplicarMovimiento}>
            <div className="form-group-custom" style={{ marginBottom: '12px' }}>
              <label htmlFor="insumo">Seleccionar Insumo</label>
              <select id="insumo" className="form-control-dark" value={movimiento.insumoId} onChange={(event) => setMovimiento({ ...movimiento, insumoId: event.target.value })} required>
                {insumos.map((item) => <option key={item.id} value={item.id}>{item.nombre} ({item.unidad})</option>)}
              </select>
            </div>
            <div className="form-group-custom" style={{ marginBottom: '12px' }}>
              <label htmlFor="tipo-movimiento">Tipo de Operación</label>
              <select id="tipo-movimiento" className="form-control-dark" value={movimiento.tipo} onChange={(event) => setMovimiento({ ...movimiento, tipo: event.target.value })}>
                {canManageStock && <option value="Entrada">Entrada (Compra de proveedor)</option>}
                <option value="Salida">Salida (Consumo en cocina/merma)</option>
              </select>
            </div>
            <div className="form-group-custom" style={{ marginBottom: '16px' }}>
              <label htmlFor="cantidad-movimiento">Cantidad</label>
              <input id="cantidad-movimiento" type="number" step="0.01" min="0.01" className="form-control-dark" placeholder="Ej. 5" value={movimiento.cantidad} onChange={(event) => setMovimiento({ ...movimiento, cantidad: event.target.value })} required />
            </div>
            <button type="submit" className="btn-gold" style={{ width: '100%', padding: '10px' }} disabled={guardando || insumos.length === 0}>
              {guardando ? 'Guardando...' : 'Procesar Registro'}
            </button>
          </form>
        </div>}
      </div>
    </AdminLayout>
  );
}
