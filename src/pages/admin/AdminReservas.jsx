
import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../auth/AuthContext';
import '../../styles/Admin/AdminReservas.css';

const API_URL = 'http://127.0.0.1:8000/api';

const codigoReserva = (reserva) =>
  reserva.codigo || `#MPP-${String(reserva.id).slice(-6)}`;

const fechaComoClave = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

const crearFormularioLocal = (fecha = fechaComoClave(new Date())) => ({
  fecha,
  sede: 'Todas',
  nombre: '',
  personas: '40',
  motivo: 'Evento corporativo',
  desde: '12:00',
  hasta: '23:00',
  anticipo: '',
  cierraPublico: true,
});

const adaptarReserva = (reserva) => ({
  ...reserva,
  mesa: reserva.mesa_numero || reserva.mesa?.numero || '',
  turno: String(reserva.hora_reserva || reserva.turno || '').slice(0, 5),
  plataformaPago: reserva.plataforma_pago || 'Web',
});

const adaptarCierre = (cierre) => ({
  ...cierre,
  sede: cierre.sede || 'Todas',
  fecha: String(cierre.fecha).slice(0, 10),
  desde: String(cierre.desde || '12:00').slice(0, 5),
  hasta: String(cierre.hasta || '23:00').slice(0, 5),
  anticipo: cierre.anticipo ?? '',
  cierraPublico: Boolean(cierre.cierra_publico),
});

const leerRespuesta = async (respuesta) => {
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    const errores = datos.errors
      ? Object.values(datos.errors).flat().join(' ')
      : '';

    throw new Error(
      errores || datos.mensaje || datos.message || 'Ocurrió un error en el servidor.'
    );
  }

  return datos;
};

const datosCierreAPI = (cierre, estado = 'Cerrado') => ({
  fecha: cierre.fecha,
  sede: cierre.sede === 'Todas' ? null : cierre.sede,
  nombre: cierre.nombre,
  personas: Number(cierre.personas),
  motivo: cierre.motivo,
  desde: cierre.desde,
  hasta: cierre.hasta,
  anticipo: cierre.anticipo === '' ? null : Number(cierre.anticipo),
  cierra_publico: Boolean(cierre.cierraPublico),
  estado,
});

export default function AdminReservas() {
  const { can, canSpecial } = useAuth();
  const canEditReservations = can('reservas', 'edit');
  const canCreateReservations = can('reservas', 'create');
  const canManageTables = canSpecial('mesas.gestionar');
  const canManageLocal = canSpecial('mesas.gestionar');
  const [pestana, setPestana] = useState('mesas');

  const [mesas, setMesas] = useState([]);
  const [reservas, setReservas] = useState([]);
  const [cierres, setCierres] = useState([]);
  const [sedeMesas, setSedeMesas] = useState('Miraflores');
  const [sedeAgenda, setSedeAgenda] = useState('Todas');

  const [cargando, setCargando] = useState(true);

  const [mesaSeleccionada, setMesaSeleccionada] = useState(null);
  const [mesaEnEdicion, setMesaEnEdicion] = useState(null);
  const [motivo, setMotivo] = useState('Mesa dañada');
  const [nuevaMesaAbierta, setNuevaMesaAbierta] = useState(false);
  const [nuevaMesa, setNuevaMesa] = useState({
    numero: '',
    capacidad: '4',
    zona: 'Salon',
    sede: 'Miraflores',
  });

  const [mesVisible, setMesVisible] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [fechaSeleccionada, setFechaSeleccionada] = useState(
    () => fechaComoClave(new Date())
  );

  const [reservaLocal, setReservaLocal] = useState(
    () => crearFormularioLocal()
  );

  const [mensaje, setMensaje] = useState('');
  const [formReservaAbierto, setFormReservaAbierto] = useState(false);
  const [nuevaReserva, setNuevaReserva] = useState({
    nombre: '',
    correo: '',
    telefono: '',
    sede: 'Miraflores',
    fecha: fechaComoClave(new Date()),
    turno: '19:00',
    personas: '2',
  });

  // ==========================================
  // CARGAR DATOS DESDE LARAVEL
  // ==========================================


  useEffect(() => {
    let activo = true;

    const cargarDatos = async () => {
      try {
        const [respuestaMesas, respuestaReservas, respuestaCierres] =
          await Promise.all([
            apiFetch(`${API_URL}/mesas`),
            apiFetch(`${API_URL}/reservas`),
            apiFetch(`${API_URL}/cierres-local`),
          ]);

        const [datosMesas, datosReservas, datosCierres] =
          await Promise.all([
            leerRespuesta(respuestaMesas),
            leerRespuesta(respuestaReservas),
            leerRespuesta(respuestaCierres),
          ]);

        if (!activo) return;

        setMesas(datosMesas);
        setReservas(datosReservas.map(adaptarReserva));
        setCierres(datosCierres.map(adaptarCierre));
      } catch (error) {
        console.error('Error actualizando reservas:', error);

        if (activo) {
          setMensaje(error.message);
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    };

    // Carga inicial
    cargarDatos();

    // Actualización automática mediante WebSocket
    window.addEventListener('reservas:actualizada', cargarDatos);

    return () => {
      activo = false;
      window.removeEventListener('reservas:actualizada', cargarDatos);
    };
  }, []);


  // ==========================================
  // GESTIÓN DE MESAS
  // ==========================================

  const cambiarEstadoMesa = async (event) => {
    event.preventDefault();

    const mesa = mesas.find((item) => item.id === mesaEnEdicion);
    if (!mesa) return;

    try {
      const datos = await leerRespuesta(
        await apiFetch(`${API_URL}/mesas/${mesa.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            estado: 'Fuera de servicio',
            motivo,
            habilitada: false,
          }),
        })
      );

      const actualizada = datos.mesa || datos;
      setMesas((actuales) =>
        actuales.map((item) =>
          item.id === mesa.id ? actualizada : item
        )
      );

      setMesaEnEdicion(null);
      setMensaje(`Mesa ${mesa.numero} fuera de servicio.`);
    } catch (error) {
      setMensaje(error.message);
    }
  };

  const habilitarMesa = async (mesaId) => {
    const mesa = mesas.find((item) => item.id === mesaId);
    if (!mesa) return;

    try {
      const datos = await leerRespuesta(
        await apiFetch(`${API_URL}/mesas/${mesa.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            estado: 'Libre',
            motivo: null,
            habilitada: true,
          }),
        })
      );

      const actualizada = datos.mesa || datos;
      setMesas((actuales) =>
        actuales.map((item) =>
          item.id === mesa.id ? actualizada : item
        )
      );

      setMesaEnEdicion(null);
      setMensaje(`Mesa ${mesa.numero} habilitada.`);
    } catch (error) {
      setMensaje(error.message);
    }
  };

  const alternarMesa = (mesa) => {
    setMesaSeleccionada(mesa.id);

    if (mesa.habilitada) {
      setMesaEnEdicion(mesa.id);
      setMotivo('Mesa dañada');
    } else {
      habilitarMesa(mesa.id);
    }
  };

  const guardarNuevaMesa = async (event) => {
    event.preventDefault();

    const numero = Number(nuevaMesa.numero);

    if (!numero || numero < 1) {
      setMensaje('Ingresa un número de mesa válido.');
      return;
    }

    if (mesas.some((mesa) => Number(mesa.numero) === numero)) {
      setMensaje(`La mesa ${String(numero).padStart(2, '0')} ya existe.`);
      return;
    }

    try {
      const datos = await leerRespuesta(
        await apiFetch(`${API_URL}/mesas`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            numero: String(numero).padStart(2, '0'),
            sede: nuevaMesa.sede,
            capacidad: Number(nuevaMesa.capacidad),
            zona: nuevaMesa.zona,
            estado: 'Libre',
            motivo: null,
            habilitada: true,
          }),
        })
      );

      const agregada = datos.mesa || datos;

      setMesas((actuales) =>
        [...actuales, agregada].sort(
          (a, b) => Number(a.numero) - Number(b.numero)
        )
      );

      setNuevaMesaAbierta(false);
      setNuevaMesa({
        numero: '',
        capacidad: '4',
        zona: 'Salon',
        sede: nuevaMesa.sede,
      });
      setMensaje(`Mesa ${agregada.numero} añadida correctamente.`);
    } catch (error) {
      setMensaje(error.message);
    }
  };

  // ==========================================
  // GESTIÓN DE RESERVAS DE CLIENTES
  // ==========================================


  const actualizarReserva = async (id, campo, valor) => {
    const reserva = reservas.find((item) => item.id === id);
    if (!reserva) return;

    let payload = {};

    if (campo === 'mesa') {
      const mesa = mesas.find(
        (item) => String(item.numero) === String(valor)
      );

      if (valor && !mesa) {
        setMensaje('La mesa seleccionada no existe.');
        return;
      }

      payload = {
        mesa_id: mesa ? mesa.id : null,
        mesa_numero: mesa ? mesa.numero : null,
        sede: mesa?.sede || reserva.sede || 'Miraflores',
      };
    } else if (campo === 'personas') {
      const cantidad = Number(valor);

      if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 8) {
        setMensaje('La cantidad de personas debe estar entre 1 y 8.');
        return;
      }

      payload = { personas: cantidad };
    } else if (campo === 'plataformaPago') {
      payload = { plataforma_pago: valor };
    } else if (campo === 'importe') {
      payload = { importe: valor === '' ? 0 : Number(valor) };
    } else if (campo === 'estado') {
      payload = { estado: valor };
    }

    try {
      const datos = await leerRespuesta(
        await apiFetch(`${API_URL}/reservas/${id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify(payload),
        })
      );

      const actualizada = adaptarReserva(datos.reserva || datos);

      setReservas((actuales) =>
        actuales.map((item) =>
          item.id === id ? actualizada : item
        )
      );

      // Mostrar advertencia si la mesa no tiene capacidad suficiente
      if (datos.aviso_capacidad) {
        setMensaje(`Advertencia: ${datos.aviso_capacidad}`);
      } else {
        setMensaje(datos.mensaje || 'Reserva actualizada correctamente.');
      }
    } catch (error) {
      setMensaje(error.message);
    }
  };


  // ==========================================
  // GESTIÓN DE RESERVAS DEL LOCAL
  // ==========================================

  const seleccionarFecha = (fecha) => {
    setFechaSeleccionada(fecha);

    const cierreExistente = cierres.find(
      (cierre) =>
        cierre.fecha === fecha &&
        (cierre.sede || 'Todas') === (reservaLocal.sede || 'Todas')
    );

    setReservaLocal(
      cierreExistente
        ? {
            ...crearFormularioLocal(fecha),
            ...cierreExistente,
          }
        : crearFormularioLocal(fecha)
    );

    setMensaje('');
  };

  const actualizarReservaLocal = (event) => {
    const { name, value, checked, type } = event.target;

    setReservaLocal((actual) => ({
      ...actual,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const guardarReservaLocal = async (event) => {
    event.preventDefault();

    if (reservaLocal.hasta <= reservaLocal.desde) {
      setMensaje('La hora de finalización debe ser posterior a la hora de inicio.');
      return;
    }

    const cierrePrevio = cierres.find(
      (cierre) =>
        cierre.fecha === fechaSeleccionada &&
        (cierre.sede || 'Todas') === (reservaLocal.sede || 'Todas')
    );

    const payload = datosCierreAPI(
      { ...reservaLocal, fecha: fechaSeleccionada },
      'Cerrado'
    );

    try {
      const url = cierrePrevio
        ? `${API_URL}/cierres-local/${cierrePrevio.id}`
        : `${API_URL}/cierres-local`;

      const respuesta = await apiFetch(url, {
        method: cierrePrevio ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });

      const datos = await leerRespuesta(respuesta);
      const guardado = adaptarCierre(datos.cierre || datos);

      setCierres((actuales) => {
        const existe = actuales.some((item) => item.id === guardado.id);

        return existe
          ? actuales.map((item) =>
              item.id === guardado.id ? guardado : item
            )
          : [...actuales, guardado];
      });

      setReservaLocal({
        ...reservaLocal,
        fecha: fechaSeleccionada,
      });

      setMensaje(
        reservaLocal.cierraPublico
          ? 'Cierre del local confirmado.'
          : 'Reserva del local registrada.'
      );
    } catch (error) {
      setMensaje(error.message);
    }
  };

  const reabrirLocal = async (cierreId) => {
    const cierre = cierres.find((item) => item.id === cierreId);
    if (!cierre) return;

    try {
      const payload = {
        ...datosCierreAPI(cierre, 'Abierto'),
        cierra_publico: false,
        estado: 'Abierto',
      };

      const datos = await leerRespuesta(
        await apiFetch(`${API_URL}/cierres-local/${cierreId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        })
      );

      const actualizado = adaptarCierre(datos.cierre || datos);

      setCierres((actuales) =>
        actuales.map((item) =>
          item.id === cierreId ? actualizado : item
        )
      );

      setMensaje('El local ha sido reabierto correctamente.');
    } catch (error) {
      setMensaje(error.message);
    }
  };

  // ==========================================
  // CALENDARIO Y RESÚMENES
  // ==========================================

  const cambiarMes = (cantidad) => {
    setMesVisible((actual) =>
      new Date(actual.getFullYear(), actual.getMonth() + cantidad, 1)
    );
  };

  const espaciosAntes =
    (new Date(mesVisible.getFullYear(), mesVisible.getMonth(), 1).getDay() + 6) % 7;

  const diasDelMes =
    new Date(mesVisible.getFullYear(), mesVisible.getMonth() + 1, 0).getDate();

  const diasCalendario = [
    ...Array(espaciosAntes).fill(null),
    ...Array.from({ length: diasDelMes }, (_, index) => index + 1),
  ];

  const cierresActivos = cierres.filter(
    (cierre) => cierre.estado === 'Cerrado' && cierre.cierraPublico
  );

  const hoy = fechaComoClave(new Date());

  const proximoCierre = cierresActivos
    .filter((cierre) => cierre.fecha >= hoy)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))[0];

  const reservasActivas = mesas.filter((mesa) => mesa.habilitada).length;
  const mesasDeSede = mesas.filter(
    (mesa) => (mesa.sede || 'Miraflores') === sedeMesas
  );
  const reservasDelDia = reservas.filter((reserva) =>
    String(reserva.fecha || '').slice(0, 10) === fechaSeleccionada &&
    !['Cancelada', 'Terminada', 'No asistio'].includes(reserva.estado) &&
    (sedeAgenda === 'Todas' || (reserva.sede || 'Miraflores') === sedeAgenda)
  );
  const reservasPorHorario = Object.entries(
    reservasDelDia.reduce((grupos, reserva) => {
      const hora = reserva.turno || 'Hora por coordinar';
      grupos[hora] = [...(grupos[hora] || []), reserva];
      return grupos;
    }, {})
  ).sort(([horaA], [horaB]) => horaA.localeCompare(horaB));

  const crearReservaCliente = async (event) => {
    event.preventDefault();
    setMensaje('');

    try {
      const datos = await leerRespuesta(await apiFetch(`${API_URL}/reservas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          ...nuevaReserva,
          sede: nuevaReserva.sede,
          personas: Number(nuevaReserva.personas),
          hora_reserva: nuevaReserva.turno,
          duracion: 90,
        }),
      }));
      const reserva = adaptarReserva(datos.reserva || datos);
      setReservas((actuales) => [...actuales, reserva]);
      setFormReservaAbierto(false);
      setNuevaReserva({
        nombre: '',
        correo: '',
        telefono: '',
        sede: 'Miraflores',
        fecha: fechaComoClave(new Date()),
        turno: '19:00',
        personas: '2',
      });
      setMensaje('Reserva registrada correctamente.');
    } catch (error) {
      setMensaje(error.message);
    }
  };

  // ==========================================
  // INTERFAZ
  // ==========================================

  return (
    <AdminLayout title="Reservas">
      <div className="admin-reservas-page">

        {cargando && (
          <p className="reservas-empty">Cargando información desde la base de datos...</p>
        )}

        <div className="admin-reservas-tabs" role="tablist" aria-label="Tipo de reserva">
          <button
            type="button"
            role="tab"
            aria-selected={pestana === 'mesas'}
            className={pestana === 'mesas' ? 'active' : ''}
            onClick={() => setPestana('mesas')}
          >
            Reserva de Mesas
          </button>

          {canManageLocal && (
            <button
              type="button"
              role="tab"
              aria-selected={pestana === 'local'}
              className={pestana === 'local' ? 'active' : ''}
              onClick={() => setPestana('local')}
            >
              Reserva de Local
            </button>
          )}
        </div>

        {pestana === 'mesas' ? (
          <div className="admin-reservas-grid">

            <section className="reservas-main-column" aria-label="Mapa y estado de mesas">

              <div className="reservas-panel">
                <div className="reservas-panel-heading">
                  <h3>Mapa de Mesas</h3>
                  <span>{mesasDeSede.length} mesas · {sedeMesas}</span>

                  <label className="reservas-sede-filter">
                    Sede
                    <select
                      value={sedeMesas}
                      onChange={(event) => setSedeMesas(event.target.value)}
                    >
                      <option>Miraflores</option>
                      <option>San Isidro</option>
                    </select>
                  </label>

                  <div className="reservas-legend">
                    <span className="legend-libre">● Libre</span>
                    <span className="legend-ocupada">● Ocupada</span>
                    <span className="legend-cobrar">● Por cobrar</span>
                  </div>
                </div>

                <div className="reservas-table-map">
                  {mesasDeSede.map((mesa) => (
                    <button
                      type="button"
                      key={mesa.id}
                      className={`reservas-table-tile status-${mesa.estado.toLowerCase().replaceAll(' ', '-')}${mesaSeleccionada === mesa.id ? ' selected' : ''}`}
                      onClick={() => setMesaSeleccionada(mesa.id)}
                      aria-pressed={mesaSeleccionada === mesa.id}
                    >
                      <strong>{mesa.numero}</strong>
                      <span>{mesa.estado}</span>
                      {mesa.motivo && <small>{mesa.motivo}</small>}
                    </button>
                  ))}
                </div>
              </div>

              <div className="reservas-panel reservas-table-panel">

                <div className="reservas-management-heading">
                  <div>
                    <h3>Gestión de mesas</h3>
                    <p>
                        {reservasActivas} operativas · {mesas.length - reservasActivas} fuera de servicio
                        {canManageTables ? ' · apaga el interruptor para sacar una mesa de servicio' : ''}
                      </p>
                  </div>

                    {canManageTables && (
                      <button
                        type="button"
                        className="reservas-primary-button"
                        onClick={() => {
                          const siguienteNumero =
                            Math.max(0, ...mesas.map((mesa) => Number(mesa.numero))) + 1;

                          setNuevaMesa({
                            numero: String(siguienteNumero),
                            capacidad: '4',
                            zona: 'Salon',
                            sede: sedeMesas,
                          });

                          setNuevaMesaAbierta(true);
                          setMensaje('');
                        }}
                      >
                        + Añadir Mesa
                      </button>
                    )}
                </div>

                <div className="reservas-table-scroll">
                  <table className="admin-reservas-table">
                    <thead>
                      <tr>
                        <th>Mesa</th>
                        <th>Sede</th>
                        <th>Capacidad</th>
                        <th>Zona</th>
                        <th>Estado</th>
                        <th>Motivo / nota</th>
                        <th>Habilitada</th>
                      </tr>
                    </thead>

                    <tbody>
                      {mesasDeSede.map((mesa) => (
                        <tr
                          key={mesa.id}
                          className={mesa.estado === 'Fuera de servicio' ? 'row-out-of-service' : ''}
                        >
                          <td>Mesa {mesa.numero}</td>
                          <td>{mesa.sede || 'Miraflores'}</td>
                          <td>{mesa.capacidad} personas</td>
                          <td>{mesa.zona}</td>

                          <td>
                            <span className={`reservas-status status-${mesa.estado.toLowerCase().replaceAll(' ', '-')}`}>
                              {mesa.estado}
                            </span>
                          </td>

                          <td>
                            {mesa.motivo || (mesa.estado === 'Libre' ? '—' : 'Con comanda abierta')}
                          </td>

                          <td>
                            {canManageTables ? (
                              <button
                                type="button"
                                className={`reservas-switch ${mesa.habilitada ? 'is-on' : 'is-off'}`}
                                role="switch"
                                aria-checked={mesa.habilitada}
                                aria-label={`${mesa.habilitada ? 'Deshabilitar' : 'Habilitar'} mesa ${mesa.numero}`}
                                onClick={() => alternarMesa(mesa)}
                              >
                                <span />
                              </button>
                            ) : (mesa.habilitada ? 'Habilitada' : 'Deshabilitada')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {canManageTables && mesaEnEdicion && (
                  <form className="reservas-status-editor" onSubmit={cambiarEstadoMesa}>
                    <strong>
                      Estado de la Mesa N° {mesas.find((mesa) => mesa.id === mesaEnEdicion)?.numero}
                    </strong>

                    <label htmlFor="reserva-motivo">¿Por qué sale de servicio?</label>

                    <select
                      id="reserva-motivo"
                      value={motivo}
                      onChange={(event) => setMotivo(event.target.value)}
                    >
                      <option>Mesa dañada</option>
                      <option>Mantenimiento</option>
                      <option>Limpieza profunda</option>
                      <option>Otro motivo</option>
                    </select>

                    <button type="submit" className="reservas-danger-button">
                      Sacar de servicio
                    </button>

                    <button
                      type="button"
                      className="reservas-cancel-button"
                      onClick={() => setMesaEnEdicion(null)}
                    >
                      Cancelar
                    </button>
                  </form>
                )}

                {canManageTables && nuevaMesaAbierta && (
                  <form className="reservas-new-table-form" onSubmit={guardarNuevaMesa}>
                    <strong>Añadir nueva mesa</strong>

                    <label>
                      Sede
                      <select
                        value={nuevaMesa.sede}
                        onChange={(event) =>
                          setNuevaMesa((actual) => ({
                            ...actual,
                            sede: event.target.value,
                          }))
                        }
                      >
                        <option>Miraflores</option>
                        <option>San Isidro</option>
                      </select>
                    </label>

                    <label>
                      Número de Mesa
                      <input
                        type="number"
                        min="1"
                        value={nuevaMesa.numero}
                        onChange={(event) =>
                          setNuevaMesa((actual) => ({
                            ...actual,
                            numero: event.target.value,
                          }))
                        }
                        required
                      />
                    </label>

                    <label>
                      Capacidad
                      <select
                        value={nuevaMesa.capacidad}
                        onChange={(event) =>
                          setNuevaMesa((actual) => ({
                            ...actual,
                            capacidad: event.target.value,
                          }))
                        }
                      >
                        <option value="2">2 personas</option>
                        <option value="4">4 personas</option>
                        <option value="6">6 personas</option>
                        <option value="8">8 personas</option>
                        <option value="10">10 personas</option>
                      </select>
                    </label>

                    <label>
                      Zona
                      <select
                        value={nuevaMesa.zona}
                        onChange={(event) =>
                          setNuevaMesa((actual) => ({
                            ...actual,
                            zona: event.target.value,
                          }))
                        }
                      >
                        <option value="Salon">Salón</option>
                        <option value="Terraza">Terraza</option>
                        <option value="Privado">Privado</option>
                      </select>
                    </label>

                    <button type="submit" className="reservas-primary-button">
                      Guardar Mesa
                    </button>

                    <button
                      type="button"
                      className="reservas-cancel-button"
                      onClick={() => setNuevaMesaAbierta(false)}
                    >
                      Cancelar
                    </button>
                  </form>
                )}

                {mensaje && (
                  <p
                    className={mensaje.startsWith('Advertencia:') ? 'reservas-warning' : 'reservas-success'}
                    role="status"
                  >
                    {mensaje}
                  </p>
                )}
              </div>
            </section>

            <aside className="reservas-panel reservas-online-panel">

              <section className="reservas-agenda" aria-label="Agenda de reservas por horario">
                <div className="reservas-agenda-heading">
                  <h3>Agenda por horario</h3>
                  <label>
                    Fecha
                    <input
                      type="date"
                      value={fechaSeleccionada}
                      onChange={(event) => setFechaSeleccionada(event.target.value)}
                    />
                  </label>
                  <label>
                    Sede
                    <select
                      value={sedeAgenda}
                      onChange={(event) => setSedeAgenda(event.target.value)}
                    >
                      <option>Todas</option>
                      <option>Miraflores</option>
                      <option>San Isidro</option>
                    </select>
                  </label>
                </div>

                {reservasPorHorario.length === 0 ? (
                  <p className="reservas-empty">
                    No hay reservas activas para esta fecha y sede.
                  </p>
                ) : (
                  <div className="reservas-agenda-list">
                    {reservasPorHorario.map(([hora, reservasHorario]) => (
                      <article className="reservas-agenda-slot" key={hora}>
                        <div className="reservas-agenda-slot-heading">
                          <strong>{hora}</strong>
                          <span>
                            {reservasHorario.length}{' '}
                            {reservasHorario.length === 1 ? 'reserva' : 'reservas'}
                            {' · '}
                            {reservasHorario.reduce(
                              (total, reserva) => total + Number(reserva.personas || 0),
                              0
                            )}{' '}
                            personas
                          </span>
                        </div>
                        <ul>
                          {reservasHorario.map((reserva) => (
                            <li key={reserva.id}>
                              <strong>{reserva.nombre || 'Reserva de local'}</strong>
                              <span>
                                {reserva.sede || 'Miraflores'}
                                {' · '}
                                {reserva.personas || 1}{' '}
                                {Number(reserva.personas) === 1 ? 'persona' : 'personas'}
                                {' · '}
                                {reserva.mesa ? `Mesa ${reserva.mesa}` : 'Mesa por asignar'}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <div className="reservas-panel-heading">
                <h3>Reservas de la Página</h3>
                <span>{reservas.length} registradas</span>
                {canCreateReservations && (
                  <button
                    type="button"
                    className="reservas-primary-button"
                    onClick={() => setFormReservaAbierto((abierto) => !abierto)}
                  >
                    {formReservaAbierto ? 'Cancelar' : '+ Nueva reserva'}
                  </button>
                )}
              </div>

              {canCreateReservations && formReservaAbierto && (
                <form className="reservas-new-table-form" onSubmit={crearReservaCliente}>
                  <strong>Registrar una reserva</strong>
                  <label>
                    Nombre
                    <input
                      value={nuevaReserva.nombre}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, nombre: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Sede
                    <select
                      value={nuevaReserva.sede}
                      onChange={(event) =>
                        setNuevaReserva({ ...nuevaReserva, sede: event.target.value })
                      }
                    >
                      <option>Miraflores</option>
                      <option>San Isidro</option>
                    </select>
                  </label>
                  <label>
                    Correo
                    <input
                      type="email"
                      value={nuevaReserva.correo}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, correo: event.target.value })}
                    />
                  </label>
                  <label>
                    Teléfono
                    <input
                      value={nuevaReserva.telefono}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, telefono: event.target.value })}
                    />
                  </label>
                  <label>
                    Fecha
                    <input
                      type="date"
                      min={fechaComoClave(new Date())}
                      value={nuevaReserva.fecha}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, fecha: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Hora
                    <input
                      type="time"
                      value={nuevaReserva.turno}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, turno: event.target.value })}
                      required
                    />
                  </label>
                  <label>
                    Personas
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={nuevaReserva.personas}
                      onChange={(event) => setNuevaReserva({ ...nuevaReserva, personas: event.target.value })}
                      required
                    />
                  </label>
                  <button type="submit" className="reservas-primary-button">Guardar reserva</button>
                </form>
              )}

              {reservas.length === 0 ? (
                <p className="reservas-empty">
                  Las nuevas reservas enviadas desde la web aparecerán aquí.
                </p>
              ) : (
                <div className="reservas-online-list">

                  <div className="reservas-online-columns">
                    <span>CÓDIGO</span>
                    <span>MESA</span>
                    <span>DETALLE</span>
                  </div>

                  {[...reservas].reverse().map((reserva) => (
                    <article className="reservas-online-item" key={reserva.id}>

                      <div className="reservas-online-controls">
                        <strong>{codigoReserva(reserva)}</strong>

                        {canEditReservations ? (
                          <select
                            aria-label={`Mesa para ${reserva.nombre || 'la reserva'}`}
                            value={reserva.mesa || ''}
                            onChange={(event) =>
                              actualizarReserva(reserva.id, 'mesa', event.target.value)
                            }
                          >
                            <option value="">Sin asignar</option>
                            {(mesas.filter(
                              (mesa) => (mesa.sede || 'Miraflores') === (reserva.sede || 'Miraflores')
                            ).length > 0
                              ? mesas.filter(
                                  (mesa) => (mesa.sede || 'Miraflores') === (reserva.sede || 'Miraflores')
                                )
                              : mesas
                            ).map((mesa) => (
                              <option key={mesa.id} value={mesa.numero} disabled={!mesa.habilitada}>
                                Mesa {mesa.numero} · {mesa.sede || 'Miraflores'}
                              </option>
                            ))}
                          </select>
                        ) : <span>{reserva.mesa ? `Mesa ${reserva.mesa}` : 'Sin asignar'}</span>}

                        {canEditReservations ? (
                          <select
                            aria-label={`Estado de ${reserva.nombre || 'la reserva'}`}
                            value={reserva.estado || 'Pendiente'}
                            onChange={(event) =>
                              actualizarReserva(reserva.id, 'estado', event.target.value)
                            }
                          >
                            <option>Pendiente</option>
                            <option>Confirmada</option>
                            <option>Sentado</option>
                            <option>Por cobrar</option>
                            <option>Terminada</option>
                            <option>Cancelada</option>
                            <option>No asistio</option>
                          </select>
                        ) : <span>{reserva.estado || 'Pendiente'}</span>}
                      </div>

                      <p>
                        <strong>{reserva.nombre || 'Reserva de local'}</strong>
                        {' · '}
                        {canEditReservations ? (
                          <select
                            value={reserva.personas || 1}
                            onChange={(e) =>
                              actualizarReserva(reserva.id, 'personas', Number(e.target.value))
                            }
                          >
                            {Array.from({ length: 8 }, (_, i) => i + 1).map((cantidad) => (
                              <option key={cantidad} value={cantidad}>
                                {cantidad} {cantidad === 1 ? 'persona' : 'personas'}
                              </option>
                            ))}
                          </select>
                        ) : <span>{reserva.personas || 1} personas</span>}
                      </p>

                      <small>
                        {reserva.fecha || 'Fecha por coordinar'}
                        {' · '}
                        {reserva.turno || 'Hora por coordinar'}
                        {' · '}
                        {reserva.sede || 'Miraflores'}
                      </small>

                      {canEditReservations && <div className="reservas-payment-controls">
                        <select
                          aria-label="Plataforma de pago"
                          value={reserva.plataformaPago || 'Web'}
                          disabled={!canEditReservations}
                          onChange={(event) =>
                            actualizarReserva(reserva.id, 'plataformaPago', event.target.value)
                          }
                        >
                          <option>Web</option>
                          <option>Yape</option>
                          <option>Transferencia</option>
                          <option>Plin</option>
                        </select>

                        <label>
                          S/
                          <input
                            aria-label="Importe recibido"
                            type="number"
                            min="0"
                            step="0.01"
                            value={reserva.importe ?? ''}
                            disabled={!canEditReservations}
                            placeholder="0.00"
                            onChange={(event) =>
                              actualizarReserva(
                                reserva.id,
                                'importe',
                                event.target.value === '' ? '' : Number(event.target.value)
                              )
                            }
                          />
                        </label>
                      </div>}
                    </article>
                  ))}
                </div>
              )}
            </aside>
          </div>
        ) : canManageLocal ? (
          <div className="reservas-local-layout">

            <section className="reservas-panel reservas-calendar-panel">

              <div className="reservas-upcoming-closure">
                <span>Próximo cierre</span>

                {proximoCierre ? (
                  <>
                    <strong>
                      {new Date(`${proximoCierre.fecha}T12:00:00`).toLocaleDateString(
                        'es-PE',
                        { weekday: 'short', day: 'numeric' }
                      )}
                    </strong>

                    <small>
                      {proximoCierre.motivo} · {proximoCierre.nombre}
                      {' · '}
                      {proximoCierre.sede || 'Todas'}
                    </small>
                  </>
                ) : (
                  <strong>Sin cierres programados</strong>
                )}
              </div>

              <div className="reservas-calendar-header">
                <button type="button" aria-label="Mes anterior" onClick={() => cambiarMes(-1)}>
                  ‹
                </button>

                <h3>
                  {mesVisible.toLocaleDateString('es-PE', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </h3>

                <button type="button" aria-label="Mes siguiente" onClick={() => cambiarMes(1)}>
                  ›
                </button>
              </div>

              <div className="reservas-calendar-grid">
                {['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'].map((dia) => (
                  <span className="reservas-weekday" key={dia}>{dia}</span>
                ))}

                {diasCalendario.map((dia, index) => {
                  if (!dia) {
                    return <span className="reservas-calendar-blank" key={`blank-${index}`} />;
                  }

                  const clave = fechaComoClave(
                    new Date(mesVisible.getFullYear(), mesVisible.getMonth(), dia)
                  );

                  const cierre = cierres.find(
                    (item) => item.fecha === clave && item.estado !== 'Abierto'
                  );

                  const esCierre = cierre?.cierraPublico;
                  const esReservaPrivada = cierre && !cierre.cierraPublico;

                  return (
                    <button
                      type="button"
                      key={clave}
                      className={`reservas-calendar-day${fechaSeleccionada === clave ? ' is-selected' : ''}${clave === hoy ? ' is-today' : ''}${esCierre ? ' is-closed' : ''}${esReservaPrivada ? ' is-booked' : ''}`}
                      aria-pressed={fechaSeleccionada === clave}
                      onClick={() => seleccionarFecha(clave)}
                    >
                      <span>{dia}</span>

                      {cierre ? (
                        <small>
                          {esCierre ? 'Cerrado' : 'Reservado'}
                          {' · '}
                          {cierre.sede || 'Todas'}
                          <br />
                          {cierre.motivo}
                        </small>
                      ) : clave === hoy ? (
                        <small>Hoy · abierto</small>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            <aside className="reservas-local-aside">

              <section className="reservas-panel reservas-local-panel">

                <div className="reservas-local-date-heading">
                  <div>
                    <h3>
                      {new Date(`${fechaSeleccionada}T12:00:00`).toLocaleDateString(
                        'es-PE',
                        {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        }
                      )}
                    </h3>

                    <span>
                      {cierres.find((cierre) => cierre.fecha === fechaSeleccionada)
                        ? (
                            cierres.find((cierre) => cierre.fecha === fechaSeleccionada)
                              .estado === 'Abierto'
                              ? 'Abierto'
                              : cierres.find((cierre) => cierre.fecha === fechaSeleccionada)
                                  .cierraPublico
                                ? 'Cerrado'
                                : 'Reservado'
                          )
                        : 'Abierto'}
                    </span>
                  </div>
                </div>

                <form className="reservas-local-form" onSubmit={guardarReservaLocal}>

                  <label>
                    Cliente
                    <input
                      name="nombre"
                      value={reservaLocal.nombre}
                      onChange={actualizarReservaLocal}
                      placeholder="Empresa o persona"
                      required
                    />
                  </label>

                  <label>
                    Afecta a
                    <select
                      name="sede"
                      value={reservaLocal.sede}
                      onChange={actualizarReservaLocal}
                    >
                      <option>Todas</option>
                      <option>Miraflores</option>
                      <option>San Isidro</option>
                    </select>
                  </label>

                  <label>
                    Personas
                    <input
                      type="number"
                      min="1"
                      name="personas"
                      value={reservaLocal.personas}
                      onChange={actualizarReservaLocal}
                      required
                    />
                  </label>

                  <label className="reservas-local-notes">
                    Motivo
                    <input
                      name="motivo"
                      value={reservaLocal.motivo}
                      onChange={actualizarReservaLocal}
                      required
                    />
                  </label>

                  <label>
                    Desde
                    <input
                      type="time"
                      name="desde"
                      value={reservaLocal.desde}
                      onChange={actualizarReservaLocal}
                      required
                    />
                  </label>

                  <label>
                    Hasta
                    <input
                      type="time"
                      name="hasta"
                      value={reservaLocal.hasta}
                      onChange={actualizarReservaLocal}
                      required
                    />
                  </label>

                  <label className="reservas-local-notes">
                    Anticipo (S/)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      name="anticipo"
                      value={reservaLocal.anticipo}
                      onChange={actualizarReservaLocal}
                      placeholder="0.00"
                    />
                  </label>

                  <label className="reservas-close-toggle">
                    <input
                      type="checkbox"
                      name="cierraPublico"
                      checked={reservaLocal.cierraPublico}
                      onChange={actualizarReservaLocal}
                    />

                    <span>
                      Cerrar al público ese día
                      <small>Bloquea nuevas reservas en la web</small>
                    </span>
                  </label>

                  {mensaje && (
                    <p className="reservas-success" role="status">{mensaje}</p>
                  )}

                  <button type="submit" className="reservas-primary-button">
                    Confirmar cierre
                  </button>

                  <button
                    type="button"
                    className="reservas-cancel-button"
                    onClick={() => {
                      setReservaLocal(crearFormularioLocal(fechaSeleccionada));
                      setMensaje('');
                    }}
                  >
                    Cancelar
                  </button>
                </form>
              </section>

              <section className="reservas-panel reservas-closed-list">

                <div className="reservas-panel-heading">
                  <h3>Días cerrados</h3>
                  <span>{cierresActivos.length} registrados</span>
                </div>

                {cierresActivos.length === 0 ? (
                  <p className="reservas-empty">No hay días cerrados.</p>
                ) : (
                  cierresActivos.map((cierre) => (
                    <div className="reservas-closed-item" key={cierre.id}>
                      <span>
                        <strong>
                          {new Date(`${cierre.fecha}T12:00:00`).toLocaleDateString(
                            'es-PE',
                            { day: 'numeric', month: 'short' }
                          )}
                        </strong>

                        <small>
                          {cierre.nombre} · {cierre.motivo} · {cierre.sede || 'Todas'}
                        </small>
                      </span>

                      <button
                        type="button"
                        onClick={() => reabrirLocal(cierre.id)}
                      >
                        Reabrir
                      </button>
                    </div>
                  ))
                )}
              </section>
            </aside>
          </div>
        ) : null}
      </div>
    </AdminLayout>
  );
}
