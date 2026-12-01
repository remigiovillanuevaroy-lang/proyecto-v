import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';

const localDate = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};
const money = (value) => Number(value || 0).toFixed(2);

export default function AdminCaja() {
  const { canSpecial } = useAuth();
  const puedeAnularComprobantes = canSpecial('comprobante.anular');
  const [comandas, setComandas] = useState([]);
  const [cierres, setCierres] = useState([]);
  const [apertura, setApertura] = useState('300');
  const [egresos, setEgresos] = useState('0');
  const [saldoReal, setSaldoReal] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [comprobanteAnular, setComprobanteAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [autorizadorEmail, setAutorizadorEmail] = useState('');
  const [autorizadorPassword, setAutorizadorPassword] = useState('');

  const cargarCaja = useCallback(async () => {
    const fecha = localDate();
    try {
      const [comandasData, cierresData] = await Promise.all([
        apiRequest(`/comandas?estado=Pagada&fecha=${fecha}`),
        apiRequest(`/cierres-caja?fecha=${fecha}`),
      ]);
      setComandas(comandasData);
      setCierres(cierresData);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarCaja();
  }, [cargarCaja]);

  const totales = useMemo(() => {
    const porMetodo = comandas.reduce((totals, comanda) => {
      const metodo = comanda.metodo_pago || 'Otro';
      totals[metodo] = (totals[metodo] || 0) + Number(comanda.total);
      return totals;
    }, {});
    return {
      porMetodo,
      efectivo: porMetodo.Efectivo || 0,
      tarjeta: porMetodo.Tarjeta || 0,
      billeteras: (porMetodo.Yape || 0) + (porMetodo.Plin || 0),
      total: comandas.reduce((sum, comanda) => sum + Number(comanda.total), 0),
    };
  }, [comandas]);

  const cierreActual = cierres[0];
  const saldoEsperado = cierreActual?.saldo_esperado
    ?? (Number(apertura || 0) + totales.efectivo - Number(egresos || 0));

  const cerrarCaja = async () => {
    setGuardando(true);
    setError('');
    try {
      await apiRequest('/cierres-caja', {
        method: 'POST',
        body: JSON.stringify({
          fecha: localDate(),
          apertura: Number(apertura),
          egresos: Number(egresos),
          saldo_real: saldoReal === '' ? null : Number(saldoReal),
        }),
      });
      await cargarCaja();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  const reabrirCaja = async () => {
    setGuardando(true);
    setError('');
    try {
      await apiRequest(`/cierres-caja/${cierreActual.id}`, { method: 'PATCH' });
      await cargarCaja();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  const cerrarAutorizacion = () => {
    setComprobanteAnular(null);
    setMotivoAnulacion('');
    setAutorizadorEmail('');
    setAutorizadorPassword('');
  };

  const anularComprobante = async (event) => {
    event.preventDefault();
    if (!comprobanteAnular) return;

    setGuardando(true);
    setError('');
    try {
      await apiRequest(`/comandas/${comprobanteAnular.id}/anular-comprobante`, {
        method: 'POST',
        body: JSON.stringify({
          motivo: motivoAnulacion,
          autorizador_email: autorizadorEmail,
          autorizador_password: autorizadorPassword,
        }),
      });
      cerrarAutorizacion();
      await cargarCaja();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <AdminLayout title="Caja y Comprobantes">
      {error && <p role="alert" style={{ color: '#f56565' }}>{error}</p>}
      {loading && <p role="status" style={{ color: 'var(--text-muted)' }}>Cargando movimientos de caja...</p>}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Ventas en Efectivo</div>
          <div className="kpi-value">S/ {money(totales.efectivo)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Pagos registrados hoy</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Tarjetas</div>
          <div className="kpi-value">S/ {money(totales.tarjeta)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Pagos registrados hoy</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Yape / Plin</div>
          <div className="kpi-value">S/ {money(totales.billeteras)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>Pagos registrados hoy</small>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Recaudado Hoy</div>
          <div className="kpi-value" style={{ color: 'var(--gold-secondary)' }}>S/ {money(totales.total)}</div>
          <small style={{ color: 'var(--text-muted)', fontSize: '11px' }}>{comandas.length} comandas pagadas</small>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
        <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-dark)', borderRadius: '6px', overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-dark)', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <h4 style={{ margin: 0, color: '#fff', fontSize: '15px' }}>Comprobantes Registrados Hoy</h4>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Registro interno; no conectado a SUNAT</span>
          </div>
          <table className="mpp-table">
            <thead><tr><th>Nº Comprobante</th><th>Hora</th><th>Cliente</th><th>Método</th><th>Total</th>{puedeAnularComprobantes && <th>Acciones</th>}</tr></thead>
            <tbody>
              {comandas.length === 0 ? (
                <tr><td colSpan={puedeAnularComprobantes ? 6 : 5} style={{ textAlign: 'center' }}>No hay comprobantes registrados hoy.</td></tr>
              ) : comandas.map((comanda) => (
                <tr key={comanda.id}>
                  <td><strong>{comanda.numero_comprobante || comanda.numero}</strong><br /><small style={{ color: 'var(--gold-secondary)' }}>{comanda.tipo_comprobante || 'Comanda'}</small></td>
                  <td>{comanda.pagado_at ? new Date(comanda.pagado_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                  <td>{comanda.cliente || 'Cliente final'}</td>
                  <td>{comanda.metodo_pago || '—'}</td>
                  <td style={{ fontWeight: 'bold' }}>S/ {money(comanda.total)}</td>
                  {puedeAnularComprobantes && (
                    <td>
                      <button
                        type="button"
                        className="btn-outline-gold"
                        onClick={() => {
                          cerrarAutorizacion();
                          setComprobanteAnular(comanda);
                        }}
                      >
                        Anular comprobante
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {comprobanteAnular && (
            <form
              onSubmit={anularComprobante}
              aria-label="Autorizar anulación de comprobante"
              style={{
                display: 'grid',
                gap: 10,
                padding: 18,
                borderTop: '1px solid var(--border-gold)',
              }}
            >
              <strong style={{ color: '#fff' }}>
                Anular {comprobanteAnular.numero_comprobante} · autorización requerida
              </strong>
              <input
                className="form-control-dark"
                aria-label="Motivo de anulación"
                placeholder="Motivo"
                value={motivoAnulacion}
                onChange={(event) => setMotivoAnulacion(event.target.value)}
                required
              />
              <input
                className="form-control-dark"
                type="email"
                aria-label="Correo del administrador autorizador"
                placeholder="Correo del Administrador o Super Administrador"
                value={autorizadorEmail}
                onChange={(event) => setAutorizadorEmail(event.target.value)}
                required
              />
              <input
                className="form-control-dark"
                type="password"
                aria-label="Contraseña del administrador autorizador"
                placeholder="Contraseña del autorizador"
                value={autorizadorPassword}
                onChange={(event) => setAutorizadorPassword(event.target.value)}
                required
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn-outline-gold" onClick={cerrarAutorizacion}>
                  Cancelar
                </button>
                <button type="submit" className="btn-gold" disabled={guardando}>
                  Confirmar anulación
                </button>
              </div>
            </form>
          )}
        </section>

        <section style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-gold)', borderRadius: '6px', padding: '20px', height: 'fit-content' }}>
          <h4 style={{ margin: '0 0 16px', color: '#fff', fontSize: '16px' }}>Cuadre y Cierre de Turno</h4>
          {cierreActual?.estado === 'Cerrada' ? (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <div style={{ color: '#48bb78', fontSize: '32px', marginBottom: '10px' }}>✓</div>
              <h5 style={{ color: '#fff' }}>Caja Cerrada</h5>
              <p style={{ color: 'var(--text-muted)', fontSize: '13px' }}>
                Saldo esperado: S/ {money(cierreActual.saldo_esperado)}
                {cierreActual.saldo_real !== null && ` · Saldo real: S/ ${money(cierreActual.saldo_real)}`}
              </p>
              <button className="btn-outline-gold" disabled={guardando} onClick={reabrirCaja}>
                Reabrir Turno
              </button>
            </div>
          ) : (
            <div>
              <div className="form-group-custom" style={{ marginBottom: 12 }}>
                <label htmlFor="apertura-caja">Apertura de caja (S/)</label>
                <input id="apertura-caja" type="number" min="0" step="0.01" className="form-control-dark" value={apertura} onChange={(event) => setApertura(event.target.value)} />
              </div>
              <div className="form-group-custom" style={{ marginBottom: 16 }}>
                <label htmlFor="egresos-caja">Egresos (S/)</label>
                <input id="egresos-caja" type="number" min="0" step="0.01" className="form-control-dark" value={egresos} onChange={(event) => setEgresos(event.target.value)} />
              </div>
              <div className="form-group-custom" style={{ marginBottom: 16 }}>
                <label htmlFor="saldo-real-caja">Saldo real contado (S/) · opcional</label>
                <input id="saldo-real-caja" type="number" min="0" step="0.01" className="form-control-dark" value={saldoReal} onChange={(event) => setSaldoReal(event.target.value)} />
              </div>
              <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '15px', lineHeight: '1.8' }}>
                <div><strong>Ingresos totales:</strong> S/ {money(totales.total)}</div>
                <div><strong>Saldo esperado en efectivo:</strong> <span style={{ color: 'var(--gold-secondary)' }}>S/ {money(saldoEsperado)}</span></div>
              </div>
              <button className="btn-gold" style={{ width: '100%', padding: '12px' }} disabled={guardando || loading} onClick={cerrarCaja}>
                {guardando ? 'Guardando...' : 'Cerrar Caja del Turno'}
              </button>
            </div>
          )}
        </section>
      </div>
    </AdminLayout>
  );
}
