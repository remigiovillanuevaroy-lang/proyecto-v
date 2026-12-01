import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';

const money = (value) => Number(value || 0).toFixed(2);

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const cargarResumen = useCallback(async () => {
    try {
      setData(await apiRequest('/reportes'));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, []);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  const hoy = data?.hoy;
  const horasVentas = data?.ventas_por_hora || [];
  const ventasMaximas = Math.max(...horasVentas.map((item) => Number(item.ventas)), 1);
  const ocupacion = hoy?.mesas_total
    ? Math.round((hoy.mesas_ocupadas / hoy.mesas_total) * 100)
    : 0;

  return (
    <AdminLayout title="Dashboard General">
      {error && <p role="alert" style={{ color: '#f56565' }}>{error}</p>}
      {!data && !error && <p role="status" style={{ color: 'var(--text-muted)' }}>Cargando resumen...</p>}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Ventas del Día</div>
          <div className="kpi-value" style={{ color: 'var(--gold-secondary)' }}>S/ {money(hoy?.ventas)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Comandas pagadas hoy</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Comandas Activas</div>
          <div className="kpi-value">{hoy?.comandas_activas ?? 0}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Pendientes de cobro</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Mesas Ocupadas</div>
          <div className="kpi-value">
            {hoy?.mesas_ocupadas ?? 0} <span style={{ fontSize: '14px', color: 'var(--text-muted)' }}>/ {hoy?.mesas_total ?? 0}</span>
          </div>
          <small style={{ color: 'var(--gold-light)', fontSize: '11px' }}>{ocupacion}% de ocupación</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Comandas Pagadas</div>
          <div className="kpi-value">{hoy?.comandas ?? 0}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Ticket promedio: S/ {money(hoy?.ticket_promedio)}</small>
        </div>
      </div>

      <section style={{
        backgroundColor: 'var(--bg-card)',
        border: '1px solid var(--border-dark)',
        borderRadius: '6px',
        padding: '20px 24px',
        marginBottom: '25px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h4 style={{ margin: 0, color: '#fff', fontSize: '16px' }}>Ventas por Hora</h4>
          <span style={{ fontSize: '12px', color: 'var(--gold-secondary)' }}>
            {new Date().toLocaleDateString('es-PE', { dateStyle: 'long' })}
          </span>
        </div>
        {horasVentas.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Aún no hay ventas registradas hoy.</p>
        ) : (
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', height: '180px', paddingTop: '10px' }}>
            {horasVentas.map((item) => (
              <div key={item.hora} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1, gap: '8px' }}>
                <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>S/{money(item.ventas)}</span>
                <div style={{
                  width: '28px',
                  height: `${Math.max((Number(item.ventas) / ventasMaximas) * 100, 4)}%`,
                  backgroundColor: 'var(--gold-secondary)',
                  borderRadius: '3px 3px 0 0',
                }} />
                <span style={{ fontSize: '11px', color: '#ccc' }}>{item.hora}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '6px', padding: '20px' }}>
        <h4 style={{ margin: '0 0 16px', color: '#fff', fontSize: '15px' }}>Últimas Reservas Registradas</h4>
        {data?.reservas_recientes?.length ? (
          <table className="mpp-table">
            <thead>
              <tr><th>Cliente</th><th>DNI</th><th>Sede</th><th>Fecha / Turno</th><th>Personas</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {data.reservas_recientes.map((reserva) => (
                <tr key={reserva.id}>
                  <td><strong>{reserva.nombre}</strong><br /><small style={{ color: 'var(--text-muted)' }}>{reserva.telefono}</small></td>
                  <td>{reserva.dni || '—'}</td>
                  <td>{reserva.sede}</td>
                  <td>{reserva.fecha} · {reserva.turno}</td>
                  <td>{reserva.personas}</td>
                  <td>{reserva.estado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Aún no hay reservas registradas.</p>
        )}
      </section>
    </AdminLayout>
  );
}
