import React, { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';

export default function AdminPersonal() {
  const [personal, setPersonal] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const cargarPersonal = useCallback(async () => {
    try {
      setPersonal(await apiRequest('/personal'));
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarPersonal();
  }, [cargarPersonal]);

  const enTurno = personal.filter((persona) => persona.estado === 'Activo').length;
  const descansando = personal.filter((persona) => persona.estado === 'Descanso').length;

  return (
    <AdminLayout title="Personal y Control de Turnos">
      {error && <p role="alert" style={{ color: '#f56565' }}>{error}</p>}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Plantilla Registrada</div>
          <div className="kpi-value">{personal.length}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Personal en la base de datos</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Personal Activo</div>
          <div className="kpi-value" style={{ color: '#48bb78' }}>{enTurno}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Estado registrado como activo</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">En Descanso</div>
          <div className="kpi-value">{descansando}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Estado registrado como descanso</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Otros estados</div>
          <div className="kpi-value">{personal.length - enTurno - descansando}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Sin incidencias calculadas</small>
        </div>
      </div>

      <div style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '6px', overflow: 'hidden' }}>
        <table className="mpp-table">
          <thead>
            <tr><th>Colaborador</th><th>Cargo</th><th>Turno Programado</th><th>Contacto</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5">Cargando personal...</td></tr>
            ) : personal.length === 0 ? (
              <tr><td colSpan="5" style={{ textAlign: 'center' }}>No hay personal registrado.</td></tr>
            ) : personal.map((persona) => (
              <tr key={persona.id}>
                <td><strong>{persona.nombre}</strong></td>
                <td><span style={{ color: 'var(--gold-secondary)' }}>{persona.cargo}</span></td>
                <td>{persona.turno}</td>
                <td>{persona.telefono || '—'}</td>
                <td>
                  <span style={{
                    padding: '3px 8px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    background: persona.estado === 'Activo' ? 'rgba(72,187,120,0.15)' : 'rgba(160,174,192,0.15)',
                    color: persona.estado === 'Activo' ? '#48bb78' : '#a0aec0',
                  }}>
                    {persona.estado}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminLayout>
  );
}
