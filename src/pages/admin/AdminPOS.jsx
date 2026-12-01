import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';

const money = (value) => Number(value || 0).toFixed(2);

const estadoMesa = (estado) => ({
  Libre: 'libre',
  Ocupada: 'ocupada',
  Reservada: 'reservada',
  'Fuera de servicio': 'fuera',
}[estado] || 'libre');

const MesaButton = React.memo(function MesaButton({ mesa, seleccionada, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(mesa)}
      className={`mesa-btn ${estadoMesa(mesa.estado)}`}
      style={{ boxShadow: seleccionada ? '0 0 0 2px #fff' : 'none' }}
      aria-label={`MESA ${mesa.numero}`}
    >
      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>MESA</span>
      <strong style={{ fontSize: '16px' }}>{mesa.numero}</strong>
      <span style={{ fontSize: '9px' }}>{mesa.capacidad}p</span>
    </button>
  );
});

export default function AdminPOS() {
  const { user, can, canSpecial } = useAuth();
  const canCreateOrder = can('pos_pedidos', 'create');
  const canEditOrders = can('pos_pedidos', 'edit');
  const canCharge = canSpecial('caja.cobrar') && canSpecial('caja.emitir_comprobante');
  const [mesas, setMesas] = useState([]);
  const [comandas, setComandas] = useState([]);
  const [platos, setPlatos] = useState([]);
  const [mesaSeleccionadaId, setMesaSeleccionadaId] = useState(null);
  const [platoId, setPlatoId] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [metodoPago, setMetodoPago] = useState('Efectivo');
  const [tipoComprobante, setTipoComprobante] = useState('Boleta');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [itemAnular, setItemAnular] = useState(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState('');
  const [autorizadorEmail, setAutorizadorEmail] = useState('');
  const [autorizadorPassword, setAutorizadorPassword] = useState('');

  const cargarDatos = useCallback(async () => {
    try {
      const [mesasData, comandasData, platosData] = await Promise.all([
        apiRequest('/mesas'),
        apiRequest('/comandas?estado=Abierta'),
        apiRequest('/platos'),
      ]);
      const mesasDisponibles = mesasData.filter((mesa) => mesa.habilitada);
      setMesas(mesasDisponibles);
      setComandas(comandasData);
      setPlatos(platosData.filter((plato) => plato.activo && plato.disponible));
      setMesaSeleccionadaId((actual) => (
        mesasDisponibles.some((mesa) => mesa.id === actual)
          ? actual
          : mesasDisponibles[0]?.id ?? null
      ));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const mesaSeleccionada = useMemo(
    () => mesas.find((mesa) => mesa.id === mesaSeleccionadaId),
    [mesas, mesaSeleccionadaId]
  );
  const comandaSeleccionada = useMemo(
    () => comandas.find((comanda) => comanda.mesa_id === mesaSeleccionadaId),
    [comandas, mesaSeleccionadaId]
  );
  const subtotal = Number(comandaSeleccionada?.subtotal || 0);
  const igv = Number(comandaSeleccionada?.igv || 0);
  const total = Number(comandaSeleccionada?.total || 0);

  const ejecutar = async (action) => {
    setGuardando(true);
    setError('');
    try {
      await action();
      await cargarDatos();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setGuardando(false);
    }
  };

  const abrirComanda = () => ejecutar(() => apiRequest('/comandas', {
    method: 'POST',
    body: JSON.stringify({
      mesa_id: mesaSeleccionadaId,
    }),
  }));

  const agregarProducto = (event) => {
    event.preventDefault();
    if (!comandaSeleccionada) return;
    ejecutar(() => apiRequest(`/comandas/${comandaSeleccionada.id}/items`, {
      method: 'POST',
      body: JSON.stringify({ plato_id: Number(platoId), cantidad: Number(cantidad) }),
    }));
    setCantidad('1');
  };

  const cobrarComanda = () => {
    if (!comandaSeleccionada) return;
    ejecutar(() => apiRequest(`/comandas/${comandaSeleccionada.id}/cobrar`, {
      method: 'POST',
      body: JSON.stringify({ metodo_pago: metodoPago, tipo_comprobante: tipoComprobante }),
    }));
  };

  const cerrarAutorizacion = () => {
    setItemAnular(null);
    setMotivoAnulacion('');
    setAutorizadorEmail('');
    setAutorizadorPassword('');
  };

  const anularProducto = (event) => {
    event.preventDefault();
    if (!comandaSeleccionada || !itemAnular) return;

    ejecutar(async () => {
      await apiRequest(`/comandas/${comandaSeleccionada.id}/items/${itemAnular.id}/anular`, {
        method: 'POST',
        body: JSON.stringify({
          motivo: motivoAnulacion,
          autorizador_email: autorizadorEmail,
          autorizador_password: autorizadorPassword,
        }),
      });
      cerrarAutorizacion();
    });
  };

  return (
    <AdminLayout title="POS y Pedidos en Salón">
      {error && <p role="alert" style={{ color: '#f56565', marginBottom: 16 }}>{error}</p>}
      {loading ? (
        <p role="status" style={{ color: 'var(--text-muted)' }}>Cargando mesas y comandas...</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '25px' }}>
          <div>
            <section style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-dark)',
              borderRadius: '6px',
              padding: '20px',
              marginBottom: '20px',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h4 style={{ margin: 0, color: '#fff', fontSize: '15px' }}>Mapa de Mesas</h4>
                <div style={{ display: 'flex', gap: '15px', fontSize: '12px' }}>
                  <span style={{ color: 'var(--gold-secondary)' }}>● Ocupada</span>
                  <span style={{ color: '#48bb78' }}>● Libre</span>
                  <span style={{ color: '#63b3ed' }}>● Reservada</span>
                </div>
              </div>
              {mesas.length === 0 ? (
                <p style={{ color: 'var(--text-muted)' }}>No hay mesas habilitadas registradas.</p>
              ) : (
                <div className="mesas-grid">
                  {mesas.map((mesa) => (
                    <MesaButton
                      key={mesa.id}
                      mesa={mesa}
                      seleccionada={mesaSeleccionadaId === mesa.id}
                      onSelect={(seleccionada) => setMesaSeleccionadaId(seleccionada.id)}
                    />
                  ))}
                </div>
              )}
            </section>

            <section style={{
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-dark)',
              borderRadius: '6px',
              padding: '20px',
            }}>
              <h4 style={{ margin: '0 0 14px', color: '#fff', fontSize: '15px' }}>Comandas en Curso</h4>
              <table className="mpp-table">
                <thead>
                  <tr><th>Mesa</th><th>Orden</th><th>Mozo</th><th>Total</th><th>Estado</th></tr>
                </thead>
                <tbody>
                  {comandas.map((comanda) => (
                    <tr
                      key={comanda.id}
                      onClick={() => setMesaSeleccionadaId(comanda.mesa_id)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>Mesa {comanda.mesa?.numero || '—'}</td>
                      <td>{comanda.numero}</td>
                      <td>{comanda.creator?.name || comanda.personal?.nombre || 'Sin asignar'}</td>
                      <td>S/ {money(comanda.total)}</td>
                      <td><span style={{ color: 'var(--gold-primary)' }}>En consumo</span></td>
                    </tr>
                  ))}
                  {comandas.length === 0 && (
                    <tr><td colSpan="5" style={{ textAlign: 'center' }}>No hay comandas abiertas.</td></tr>
                  )}
                </tbody>
              </table>
            </section>
          </div>

          <section style={{
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-gold)',
            borderRadius: '6px',
            padding: '20px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}>
            <div>
              <div style={{ borderBottom: '1px solid var(--border-dark)', paddingBottom: '12px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <h3 style={{ margin: 0, color: '#fff', fontSize: '18px' }}>Mesa {mesaSeleccionada?.numero || '—'}</h3>
                  <span className={`mesa-btn ${estadoMesa(mesaSeleccionada?.estado)}`} style={{ width: 'auto', height: 'auto', padding: '2px 10px', borderRadius: '4px', fontSize: '11px', textTransform: 'uppercase' }}>
                    {mesaSeleccionada?.estado || 'Sin mesa'}
                  </span>
                </div>
                <small style={{ color: 'var(--text-muted)' }}>
                  Capacidad: {mesaSeleccionada?.capacidad || 0} comensales
                </small>
              </div>

              {comandaSeleccionada ? (
                <>
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '14px' }}>
                    <div><strong>Comanda:</strong> {comandaSeleccionada.numero}</div>
                    <div>
                      <strong>Mozo:</strong>{' '}
                      {comandaSeleccionada.creator?.name || comandaSeleccionada.personal?.nombre || 'Sin asignar'}
                    </div>
                  </div>
                  <table style={{ width: '100%', fontSize: '13px', color: '#fff', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-dark)', fontSize: '11px' }}>
                        <th style={{ textAlign: 'left', padding: '6px 0' }}>ITEM</th>
                        <th style={{ textAlign: 'center' }}>CANT</th>
                        <th style={{ textAlign: 'right' }}>TOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comandaSeleccionada.items.map((item) => (
                        <tr key={item.id} style={{ borderBottom: '1px solid #232328' }}>
                          <td style={{ padding: '8px 0' }}>
                            {item.nombre}
                            {item.anulado_at && <small style={{ display: 'block', color: '#fca5a5' }}>Anulado</small>}
                            {canEditOrders && !item.anulado_at && item.estado !== 'Entregado' && (
                              <button
                                type="button"
                                className="btn-outline-gold"
                                style={{ marginTop: 4, padding: '3px 7px', fontSize: 10 }}
                                onClick={() => {
                                  cerrarAutorizacion();
                                  setItemAnular(item);
                                }}
                              >
                                Solicitar anulación
                              </button>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>{item.cantidad}</td>
                          <td style={{ textAlign: 'right' }}>
                            S/ {money(item.anulado_at ? 0 : item.subtotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {itemAnular && (
                    <form
                      onSubmit={anularProducto}
                      aria-label="Autorizar anulación de producto"
                      style={{
                        display: 'grid',
                        gap: 8,
                        marginTop: 14,
                        padding: 12,
                        border: '1px solid var(--border-gold)',
                        borderRadius: 5,
                      }}
                    >
                      <strong style={{ color: '#fff', fontSize: 12 }}>
                        Anular {itemAnular.nombre} · autorización requerida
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
                  {canEditOrders && (
                    <form onSubmit={agregarProducto} style={{ display: 'flex', gap: 8, marginTop: 16 }}>
                      <select aria-label="Producto" className="form-control-dark" value={platoId} onChange={(event) => setPlatoId(event.target.value)} required>
                        <option value="">Selecciona un producto</option>
                        {platos.map((plato) => (
                          <option key={plato.id} value={plato.id}>{plato.nombre} · S/ {money(plato.precio)}</option>
                        ))}
                      </select>
                      <input
                        aria-label="Cantidad"
                        className="form-control-dark"
                        type="number"
                        min="1"
                        max="100"
                        value={cantidad}
                        onChange={(event) => setCantidad(event.target.value)}
                        style={{ width: 76 }}
                        required
                      />
                      <button className="btn-outline-gold" type="submit" disabled={guardando || platos.length === 0}>Agregar</button>
                    </form>
                  )}

                  <div style={{ borderTop: '1px solid var(--border-gold)', marginTop: '20px', paddingTop: '14px', fontSize: '13px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', marginBottom: '4px' }}>
                      <span>Subtotal:</span><span>S/ {money(subtotal)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)', marginBottom: '6px' }}>
                      <span>I.G.V. (18%):</span><span>S/ {money(igv)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fff', fontSize: '18px', fontWeight: 'bold' }}>
                      <span>TOTAL:</span><span style={{ color: 'var(--gold-secondary)' }}>S/ {money(total)}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: 'center', padding: '40px 10px', color: 'var(--text-muted)' }}>
                  {['Libre', 'Reservada'].includes(mesaSeleccionada?.estado) ? (
                    <>
                      <p>{mesaSeleccionada.estado === 'Reservada' ? 'Mesa reservada: confirma la llegada del cliente para abrir la comanda.' : 'Esta mesa se encuentra libre en este momento.'}</p>
                      <p>Atiende: {user?.name}</p>
                      {canCreateOrder && (
                        <button className="btn-gold" disabled={!mesaSeleccionada || guardando} onClick={abrirComanda}>
                          + {mesaSeleccionada.estado === 'Reservada' ? 'Atender Reserva / Abrir Comanda' : 'Abrir Comanda / Ocupar Mesa'}
                        </button>
                      )}
                    </>
                  ) : (
                    <p>Selecciona una mesa libre o consulta su comanda en curso.</p>
                  )}
                </div>
              )}
            </div>

            {comandaSeleccionada && canCharge && (
              <div style={{ marginTop: '20px', display: 'grid', gap: 8 }}>
                <select aria-label="Método de pago" className="form-control-dark" value={metodoPago} onChange={(event) => setMetodoPago(event.target.value)}>
                  <option value="Efectivo">Efectivo</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Yape">Yape</option>
                  <option value="Plin">Plin</option>
                  <option value="Transferencia">Transferencia</option>
                </select>
                <select aria-label="Tipo de comprobante" className="form-control-dark" value={tipoComprobante} onChange={(event) => setTipoComprobante(event.target.value)}>
                  <option value="Boleta">Boleta</option>
                  <option value="Factura">Factura</option>
                </select>
                <button className="btn-gold" disabled={guardando || total <= 0} onClick={cobrarComanda}>
                  Cobrar y Liberar Mesa (S/ {money(total)})
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
}
