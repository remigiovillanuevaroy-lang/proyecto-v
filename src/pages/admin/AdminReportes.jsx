import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';

const dateValue = (date) => {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};
const money = (value) => Number(value || 0).toFixed(2);

export default function AdminReportes() {
  const today = dateValue(new Date());
  const [desde, setDesde] = useState(`${today.slice(0, 7)}-01`);
  const [hasta, setHasta] = useState(today);
  const [filtros, setFiltros] = useState({ desde: `${today.slice(0, 7)}-01`, hasta: today });
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const cargarReporte = useCallback(async () => {
    try {
      const params = new URLSearchParams(filtros);
      setData(await apiRequest(`/reportes?${params.toString()}`));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [filtros]);

  useEffect(() => {
    cargarReporte();
  }, [cargarReporte]);

  const buscar = (event) => {
    event.preventDefault();
    setFiltros({ desde, hasta });
  };
  const resumen = data?.periodo;
  const productos = data?.top_productos || [];

  return (
    <AdminLayout title="Reportes y Estadísticas de Venta">
      {error && <p role="alert" style={{ color: '#f56565' }}>{error}</p>}
      <form onSubmit={buscar} style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-dark)',
        borderRadius: '6px',
        padding: '16px 20px',
        marginBottom: '20px',
        display: 'flex',
        gap: '16px',
        alignItems: 'center',
        flexWrap: 'wrap',
      }}>
        <label style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
          Desde <input type="date" className="form-control-dark" value={desde} max={hasta} onChange={(event) => setDesde(event.target.value)} required />
        </label>
        <label style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
          Hasta <input type="date" className="form-control-dark" value={hasta} min={desde} max={today} onChange={(event) => setHasta(event.target.value)} required />
        </label>
        <button type="submit" className="btn-outline-gold" style={{ padding: '7px 12px' }}>Consultar</button>
      </form>

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Ventas del Período</div>
          <div className="kpi-value" style={{ color: 'var(--gold-secondary)' }}>S/ {money(resumen?.ventas)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>{filtros.desde} a {filtros.hasta}</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Ticket Promedio</div>
          <div className="kpi-value">S/ {money(resumen?.ticket_promedio)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Por comanda pagada</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Comandas Pagadas</div>
          <div className="kpi-value">{resumen?.ordenes ?? 0}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Registradas en el período</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Producto Más Vendido</div>
          <div className="kpi-value" style={{ fontSize: '18px', color: 'var(--gold-light)' }}>{resumen?.producto_destacado || '—'}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Según unidades vendidas</small>
        </div>
      </div>

      <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '6px', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-dark)' }}>
          <h4 style={{ margin: 0, color: '#fff', fontSize: '15px' }}>Productos Más Vendidos</h4>
        </div>
        <table className="mpp-table">
          <thead><tr><th>Ranking</th><th>Producto</th><th>Unidades Vendidas</th><th>Total Vendido</th></tr></thead>
          <tbody>
            {productos.length === 0 ? (
              <tr><td colSpan="4" style={{ textAlign: 'center' }}>No hay ventas en el período seleccionado.</td></tr>
            ) : productos.map((producto, index) => (
              <tr key={producto.nombre}>
                <td>
                  <span style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: index === 0 ? 'var(--gold-secondary)' : '#27272e',
                    color: index === 0 ? '#000' : '#fff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 'bold',
                    fontSize: '12px',
                  }}>{index + 1}</span>
                </td>
                <td><strong>{producto.nombre}</strong></td>
                <td>{producto.unidades}</td>
                <td style={{ color: 'var(--gold-secondary)', fontWeight: 'bold' }}>S/ {money(producto.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
