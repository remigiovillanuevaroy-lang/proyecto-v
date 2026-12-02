
import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock3,
  CreditCard,
  Download,
  Landmark,
  LockKeyhole,
  ShieldCheck,
  Smartphone,
  Wallet
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import '../styles/Reservas.css';

const API_URL = 'http://127.0.0.1:8000/api';

const METODOS_PAGO = [
  {
    id: 'Tarjeta',
    icon: CreditCard,
    detail: 'Pago con tarjeta en pasarela de demostración.'
  },
  {
    id: 'Yape',
    icon: Smartphone,
    detail: 'Se confirmará una operación de prueba con Yape.'
  },
  {
    id: 'Plin',
    icon: Smartphone,
    detail: 'Se confirmará una operación de prueba con Plin.'
  },
  {
    id: 'Transferencia',
    icon: Landmark,
    detail: 'Se registrará una transferencia de prueba.'
  },
  {
    id: 'PagoEfectivo',
    icon: Wallet,
    detail: 'Se generará un pago en efectivo de demostración.'
  }
];

const fechaLocal = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

const fechaLarga = (fecha) =>
  new Date(`${fecha}T12:00:00`).toLocaleDateString('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

const montoGarantia = (personas) => Number(personas) * 20;

const leerRespuesta = async (respuesta) => {
  const datos = await respuesta.json().catch(() => ({}));

  if (!respuesta.ok) {
    const primerError = datos.errors
      ? Object.values(datos.errors).flat()[0]
      : null;

    const error = new Error(
      primerError ||
      datos.message ||
      datos.mensaje ||
      'Ocurrió un error al comunicarse con el servidor.'
    );
    error.status = respuesta.status;
    throw error;
  }

  return datos;
};

export default function Reservas() {
  const [searchParams] = useSearchParams();
  const fechaActual = fechaLocal(new Date());

  const [form, setForm] = useState({
    dni: '',
    nombre: '',
    correo: '',
    telefono: '',
    sede: 'Miraflores',
    fecha: searchParams.get('fecha') || fechaActual,
    turno: searchParams.get('hora') || '20:30',
    personas: searchParams.get('personas') || '4',
    comentarios: ''
  });

  const [paso, setPaso] = useState(1);
  const [metodoPago, setMetodoPago] = useState('Tarjeta');
  const [aceptaPoliticas, setAceptaPoliticas] = useState(false);
  const [reservaConfirmada, setReservaConfirmada] = useState(null);
  const [mesaSugerida, setMesaSugerida] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [horariosDisponibles, setHorariosDisponibles] = useState([]);
  const [cargandoDisponibilidad, setCargandoDisponibilidad] = useState(true);
  const [errorDisponibilidad, setErrorDisponibilidad] = useState('');
  const [recargarDisponibilidad, setRecargarDisponibilidad] = useState(0);

  const mostrarErrorReserva = useCallback((mensaje) => {
    const esDisponibilidad = /disponibilidad|disponible|local está cerrado/i.test(mensaje);
    const modoOscuro = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;

    void Swal.fire({
      icon: esDisponibilidad ? 'warning' : 'error',
      title: esDisponibilidad
        ? 'No hay disponibilidad'
        : 'No se pudo completar la reserva',
      text: mensaje,
      background: modoOscuro ? '#1c1814' : '#fffaf1',
      color: modoOscuro ? '#f5f0e8' : '#30271b',
      iconColor: esDisponibilidad
        ? (modoOscuro ? '#d3aa5e' : '#9a6b1f')
        : (modoOscuro ? '#ff8b7b' : '#b83c30'),
      showCloseButton: true,
      confirmButtonText: 'Entendido',
      buttonsStyling: false,
      customClass: {
        popup: `booking-alert-popup booking-alert-${modoOscuro ? 'dark' : 'light'}`,
        title: 'booking-alert-title',
        htmlContainer: 'booking-alert-message',
        confirmButton: 'booking-alert-confirm'
      }
    });
  }, []);

  // Consultar disponibilidad al cambiar la sede, fecha o cantidad de personas.
  useEffect(() => {
    const controlador = new AbortController();
    let activo = true;
    const parametros = new URLSearchParams({
      fecha: form.fecha,
      sede: form.sede,
      personas: form.personas
    });

    setHorariosDisponibles([]);
    setCargandoDisponibilidad(true);
    setErrorDisponibilidad('');

    fetch(`${API_URL}/reservas/disponibilidad?${parametros}`, {
      headers: { Accept: 'application/json' },
      signal: controlador.signal
    })
      .then(leerRespuesta)
      .then((datos) => {
        if (!activo) return;

        const horarios = datos.horarios || [];
        setHorariosDisponibles(horarios);
        setForm((actual) => ({
          ...actual,
          turno: horarios.some((horario) => horario.hora === actual.turno)
            ? actual.turno
            : horarios[0]?.hora || ''
        }));
      })
      .catch((error) => {
        if (!activo || error.name === 'AbortError') return;

        console.error('Error consultando disponibilidad:', error);
        setHorariosDisponibles([]);
        setErrorDisponibilidad(
          error.message || 'No se pudo consultar la disponibilidad.'
        );
        setForm((actual) => ({ ...actual, turno: '' }));
      })
      .finally(() => {
        if (activo) setCargandoDisponibilidad(false);
      });

    return () => {
      activo = false;
      controlador.abort();
    };
  }, [form.fecha, form.personas, form.sede, recargarDisponibilidad]);

  // Control de campos del formulario
  const handleChange = (e) => {
    const { name, value } = e.target;
    let newValue = value;

    if (name === 'dni') {
      newValue = value.replace(/[^0-9]/g, '').slice(0, 8);
    } else if (name === 'telefono') {
      let numericValue = value.replace(/[^0-9]/g, '');
      numericValue = numericValue.slice(0, 9);

      if (numericValue.length > 0 && numericValue[0] !== '9') {
        numericValue = '9' + numericValue.substring(1);
      }

      newValue = numericValue;
    }

    setForm((actual) => ({
      ...actual,
      [name]: newValue
    }));

    if (['fecha', 'personas', 'sede'].includes(name)) {
      setMesaSugerida(null);
      setHorariosDisponibles([]);
      setCargandoDisponibilidad(true);
      setErrorDisponibilidad('');
    }
  };

  // Solo permite continuar con un horario que la API confirmó como disponible.
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (cargandoDisponibilidad) return;

    if (errorDisponibilidad) {
      mostrarErrorReserva(errorDisponibilidad);
      return;
    }

    const horario = horariosDisponibles.find(
      (item) => item.hora === form.turno
    );

    if (!horario) {
      mostrarErrorReserva(
        'No hay horarios disponibles para esa fecha, sede y cantidad de personas.'
      );
      return;
    }

    setMesaSugerida(horario.mesa);
    setPaso(2);
  };

  // Registrar reserva en Laravel y MariaDB
  const confirmarPago = async () => {
    if (!aceptaPoliticas) {
      mostrarErrorReserva(
        'Acepta las políticas para confirmar la garantía.'
      );
      return;
    }

    if (procesando) return;

    setProcesando(true);
    try {
      const garantia = montoGarantia(form.personas);

      // Datos compatibles con ReservaController
      const payload = {
        dni: form.dni,
        nombre: form.nombre,
        correo: form.correo,
        telefono: form.telefono,
        sede: form.sede,
        fecha: form.fecha,
        hora_reserva: form.turno,
        turno: form.turno,
        personas: Number(form.personas),
        duracion: 105,
        mesa_id: mesaSugerida?.id || null,
        mesa_numero: mesaSugerida?.numero || null,
        comentarios: form.comentarios || null,
        estado: 'Confirmada',
        plataforma_pago: metodoPago,
        importe: garantia,
        garantia: garantia,
        pago_estado: 'Simulado',
        origen: 'Web'
      };

      const respuesta = await fetch(`${API_URL}/reservas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload)
      });

      const datos = await leerRespuesta(respuesta);

      // Laravel devuelve la reserva dentro de la propiedad "reserva"
      const reservaGuardada = datos.reserva || datos;

      if (!reservaGuardada.id || !reservaGuardada.codigo) {
        throw new Error(
          'El servidor respondió, pero no devolvió los datos de la reserva.'
        );
      }

      // Adaptar la respuesta del backend al formato de la interfaz
      const nueva = {
        id: reservaGuardada.id,
        codigo: reservaGuardada.codigo,
        ...form,
        mesa:
          reservaGuardada.mesa_numero ||
          reservaGuardada.mesa?.numero ||
          mesaSugerida?.numero ||
          '',
        estado: reservaGuardada.estado,
        plataformaPago:
          reservaGuardada.plataforma_pago || metodoPago,
        importe: Number(reservaGuardada.importe ?? garantia),
        garantia: Number(reservaGuardada.garantia ?? garantia),
        pagoEstado: reservaGuardada.pago_estado || 'Simulado',
        fechaRegistro: new Date().toLocaleDateString('es-PE')
      };

      setReservaConfirmada(nueva);
      setPaso(3);

    } catch (error) {
      console.error('Error registrando reserva:', error);

      if (error.status === 422) {
        setPaso(1);
        setMesaSugerida(null);
        setRecargarDisponibilidad((actual) => actual + 1);
      }

      mostrarErrorReserva(
        error.message ||
        'No se pudo registrar la reserva. Inténtalo nuevamente.'
      );

    } finally {
      setProcesando(false);
    }
  };

  // Volver a realizar otra reserva
  const volverAReservar = () => {
    setPaso(1);
    setReservaConfirmada(null);
    setAceptaPoliticas(false);
    setMesaSugerida(null);
    setMetodoPago('Tarjeta');

    setForm({
      dni: '',
      nombre: '',
      correo: '',
      telefono: '',
      sede: 'Miraflores',
      fecha: fechaActual,
      turno: '20:30',
      personas: '4',
      comentarios: ''
    });
  };

  // Descargar comprobante de reserva
  const descargarComprobante = () => {
    const reserva = reservaConfirmada;

    const contenido = [
      'MI PROPIEDAD PRIVADA - COMPROBANTE DE RESERVA',
      `Código: ${reserva.codigo}`,
      `Cliente: ${reserva.nombre}`,
      `DNI: ${reserva.dni}`,
      `Sede: ${reserva.sede}`,
      `Fecha: ${fechaLarga(reserva.fecha)}`,
      `Hora: ${reserva.turno}`,
      `Personas: ${reserva.personas}`,
      `Mesa: ${reserva.mesa || 'Por asignar al llegar'}`,
      `Garantía de prueba: S/ ${Number(reserva.garantia).toFixed(2)}`,
      `Método: ${reserva.plataformaPago}`,
      'Estado del pago: Simulado, no se realizó ningún cobro real.'
    ].join('\n');

    const archivo = new Blob([contenido], {
      type: 'text/plain;charset=utf-8'
    });

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');

    enlace.href = url;
    enlace.download = `comprobante-${reserva.codigo}.txt`;
    enlace.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />

      <main className="booking-page">

        {paso < 3 && (
          <div className="booking-stepper" aria-label="Progreso de reserva">
            {['Reserva', 'Pago', 'Confirmación'].map((nombre, index) => {
              const numero = index + 1;
              const Icon =
                numero === 1
                  ? CalendarDays
                  : numero === 2
                    ? CreditCard
                    : Check;

              return (
                <div
                  className={`booking-step${paso === numero ? ' is-current' : ''}${paso > numero ? ' is-complete' : ''}`}
                  key={nombre}
                >
                  <span>
                    {paso > numero ? <Check size={14} /> : numero}
                  </span>

                  <strong>{nombre}</strong>

                  {numero < 3 && <i />}

                  <Icon
                    className="booking-step-mobile-icon"
                    size={14}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* PASO 1: DATOS DE LA RESERVA */}
        {paso === 1 && (
          <section className="booking-section">
            <header className="booking-heading">
              <h1>Haz tu reserva</h1>
              <p>
                Reserva tu mesa y disfruta de una experiencia gastronómica única.
              </p>
            </header>

            <form
              className="booking-card booking-form"
              onSubmit={handleSubmit}
            >
              <div className="booking-form-grid">

                <label>
                  DNI / Documento

                  <input
                    type="text"
                    name="dni"
                    value={form.dni}
                    onChange={handleChange}
                    autoComplete="off"
                    placeholder="Tu DNI"
                    required
                    maxLength={8}
                    pattern="[0-9]{8}"
                    inputMode="numeric"
                    title="Debe ingresar exactamente 8 números"
                  />
                </label>

                <label>
                  Nombre completo

                  <input
                    name="nombre"
                    value={form.nombre}
                    onChange={handleChange}
                    autoComplete="name"
                    placeholder="Tu nombre y apellido"
                    required
                  />
                </label>

                <label>
                  Correo electrónico

                  <input
                    type="email"
                    name="correo"
                    value={form.correo}
                    onChange={handleChange}
                    autoComplete="email"
                    placeholder="Tu correo"
                    required
                  />
                </label>

                <label>
                  Teléfono

                  <input
                    type="tel"
                    name="telefono"
                    value={form.telefono}
                    onChange={handleChange}
                    autoComplete="tel"
                    placeholder="Tu teléfono"
                    required
                    maxLength={9}
                    pattern="9[0-9]{8}"
                    inputMode="numeric"
                    title="Debe empezar con 9 y tener 9 números en total"
                  />
                </label>

                <label>
                  Sede

                  <select
                    name="sede"
                    value={form.sede}
                    onChange={handleChange}
                  >
                    <option value="Miraflores">Miraflores</option>
                    <option value="San Isidro">San Isidro</option>
                  </select>
                </label>

                <label>
                  Fecha

                  <input
                    type="date"
                    name="fecha"
                    value={form.fecha}
                    onChange={handleChange}
                    min={fechaActual}
                    required
                  />
                </label>

                <label>
                  Número de personas

                  <select
                    name="personas"
                    value={form.personas}
                    onChange={handleChange}
                    required
                  >
                    <option value="1">1 persona</option>
                    <option value="2">2 personas</option>
                    <option value="3">3 personas</option>
                    <option value="4">4 personas</option>
                    <option value="5">5 personas</option>
                    <option value="6">6 personas</option>
                    <option value="7">7 personas</option>
                    <option value="8">8 personas</option>
                  </select>
                </label>

                <fieldset className="booking-slot-field">
                  <legend>Elige una hora disponible</legend>

                  {cargandoDisponibilidad && (
                    <p className="booking-slot-message" role="status">
                      Consultando horarios disponibles...
                    </p>
                  )}

                  {errorDisponibilidad && (
                    <div className="booking-slot-error" role="alert">
                      <span>{errorDisponibilidad}</span>
                      <button
                        type="button"
                        onClick={() => setRecargarDisponibilidad((actual) => actual + 1)}
                      >
                        Volver a consultar
                      </button>
                    </div>
                  )}

                  {!cargandoDisponibilidad && !errorDisponibilidad && horariosDisponibles.length === 0 && (
                    <p className="booking-slot-message" role="status">
                      No hay horarios disponibles. Prueba otra fecha, sede o cantidad de personas.
                    </p>
                  )}

                  {!cargandoDisponibilidad && horariosDisponibles.length > 0 && (
                    <div className="booking-slot-grid">
                      {horariosDisponibles.map((horario) => (
                        <button
                          key={horario.hora}
                          type="button"
                          className={`booking-slot${form.turno === horario.hora ? ' is-selected' : ''}`}
                          aria-pressed={form.turno === horario.hora}
                          onClick={() => {
                            setForm((actual) => ({ ...actual, turno: horario.hora }));
                            setMesaSugerida(horario.mesa);
                          }}
                        >
                          <Clock3 size={16} />
                          <strong>{horario.hora}</strong>
                          <span>{horario.turno}</span>
                          <small>
                            {horario.mesas_disponibles}{' '}
                            {horario.mesas_disponibles === 1 ? 'mesa disponible' : 'mesas disponibles'}
                          </small>
                        </button>
                      ))}
                    </div>
                  )}
                </fieldset>

                <label className="booking-notes-field">
                  Comentarios

                  <textarea
                    name="comentarios"
                    rows="3"
                    value={form.comentarios}
                    onChange={handleChange}
                    placeholder="¿Alguna petición especial?"
                  />
                </label>

              </div>

              <button
                className="booking-primary-button"
                type="submit"
                disabled={
                  cargandoDisponibilidad ||
                  !horariosDisponibles.some((horario) => horario.hora === form.turno)
                }
              >
                Continuar con la reserva
              </button>
            </form>
          </section>
        )}

        {/* PASO 2: PAGO SIMULADO */}
        {paso === 2 && (
          <section className="booking-section booking-payment-section">
            <header className="booking-heading">
              <h1>Confirma tu reserva</h1>
              <p>
                Elige el método para registrar la garantía de tu mesa.
              </p>
            </header>

            <div className="booking-checkout-layout">

              <div className="booking-payment-column">

                <div className="booking-hold-notice">
                  <ShieldCheck size={15} />

                  <span>
                    La disponibilidad se validará otra vez al confirmar.
                  </span>
                </div>

                <section className="booking-card booking-methods-card">
                  <div className="booking-card-heading">
                    <div>
                      <h2>Método de pago</h2>
                      <p>
                        Pago de demostración, no se realizará ningún cobro real.
                      </p>
                    </div>

                    <ShieldCheck size={20} />
                  </div>

                  <div className="booking-method-grid">
                    {METODOS_PAGO.map(({ id, icon: Icon }) => (
                      <button
                        type="button"
                        className={`booking-method${metodoPago === id ? ' is-selected' : ''}`}
                        key={id}
                        onClick={() => setMetodoPago(id)}
                        aria-pressed={metodoPago === id}
                      >
                        <Icon size={18} />

                        <span>
                          {id === 'PagoEfectivo' ? 'PagoEfectivo' : id}
                        </span>
                      </button>
                    ))}
                  </div>

                  <div className="booking-demo-payment">
                    <LockKeyhole size={17} />

                    <div>
                      <strong>
                        {METODOS_PAGO.find(
                          (metodo) => metodo.id === metodoPago
                        )?.detail}
                      </strong>

                      <span>
                        Este prototipo solo registra la reserva.
                        No solicita ni guarda datos bancarios.
                      </span>
                    </div>
                  </div>

                  <div className="booking-payment-footnote">
                    La garantía se calcula a S/ 20.00 por persona y se registra como simulada.
                  </div>
                </section>
              </div>

              <aside className="booking-card booking-summary-card">
                <h2>Resumen</h2>
                <p>Revisa los datos de tu reserva</p>

                <dl>
                  <div>
                    <dt>A nombre de</dt>
                    <dd>{form.nombre}</dd>
                  </div>

                  <div>
                    <dt>Sede</dt>
                    <dd>{form.sede}</dd>
                  </div>

                  <div>
                    <dt>Fecha</dt>
                    <dd>{fechaLarga(form.fecha)}</dd>
                  </div>

                  <div>
                    <dt>Hora</dt>
                    <dd>{form.turno}</dd>
                  </div>

                  <div>
                    <dt>Personas</dt>
                    <dd>
                      {form.personas}{' '}
                      {Number(form.personas) === 1 ? 'persona' : 'personas'}
                    </dd>
                  </div>

                  {mesaSugerida && (
                    <div>
                      <dt>Mesa sugerida</dt>
                      <dd>Mesa {mesaSugerida.numero}</dd>
                    </div>
                  )}
                </dl>

                <div className="booking-total">
                  <span>Garantía (S/ 20 × persona)</span>

                  <strong>
                    S/ {montoGarantia(form.personas).toFixed(2)}
                  </strong>
                </div>

                <label className="booking-policy-check">
                  <input
                    type="checkbox"
                    checked={aceptaPoliticas}
                    onChange={(event) => {
                      setAceptaPoliticas(event.target.checked);
                    }}
                  />

                  <span>
                    Acepto las políticas de privacidad y cancelación.
                  </span>
                </label>

                <button
                  className="booking-primary-button booking-pay-button"
                  type="button"
                  onClick={confirmarPago}
                  disabled={procesando}
                >
                  <LockKeyhole size={15} />

                  {procesando
                    ? 'Registrando reserva...'
                    : `Confirmar garantía · S/ ${montoGarantia(form.personas).toFixed(2)}`}
                </button>

                <button
                  className="booking-back-button"
                  type="button"
                  disabled={procesando}
                  onClick={() => {
                    setPaso(1);
                    setMesaSugerida(null);
                  }}
                >
                  <ArrowLeft size={14} />
                  Volver a los datos
                </button>

                <small className="booking-summary-note">
                  Operación simulada para demostración.
                </small>
              </aside>
            </div>
          </section>
        )}

        {/* PASO 3: CONFIRMACIÓN */}
        {paso === 3 && reservaConfirmada && (
          <section className="booking-section booking-confirmation-section">

            <div className="booking-complete-mark">
              <Check size={22} />
            </div>

            <header className="booking-heading">
              <h1>¡Reserva confirmada!</h1>

              <p>
                Gracias, {reservaConfirmada.nombre}.
                Te esperamos para compartir buenos momentos.
              </p>

              <p>
                El detalle de tu reserva está listo para guardar en el comprobante.
              </p>
            </header>

            <article className="booking-card booking-ticket">

              <div className="booking-ticket-top">
                <div>
                  <span>CÓDIGO DE RESERVA</span>
                  <strong>{reservaConfirmada.codigo}</strong>
                </div>

                <CalendarDays size={21} />
              </div>

              <dl>
                <div>
                  <dt>Sede</dt>
                  <dd>{reservaConfirmada.sede}</dd>
                  <small>{reservaConfirmada.telefono}</small>
                </div>

                <div>
                  <dt>Fecha y hora</dt>
                  <dd>{fechaLarga(reservaConfirmada.fecha)}</dd>
                  <small>{reservaConfirmada.turno}</small>
                </div>

                <div>
                  <dt>Personas</dt>
                  <dd>
                    {reservaConfirmada.personas}{' '}
                    {Number(reservaConfirmada.personas) === 1
                      ? 'persona'
                      : 'personas'}
                  </dd>
                </div>
              </dl>

              <p className="booking-ticket-hint">
                Guarda este código y preséntalo al llegar.
              </p>

              <div className="booking-payment-status">
                <span>
                  <Check size={13} />
                  Garantía registrada
                </span>

                <small>Pago simulado</small>
              </div>

              <div className="booking-ticket-total">
                <span>Garantía</span>

                <strong>
                  S/ {Number(reservaConfirmada.garantia).toFixed(2)}
                </strong>
              </div>

              <div className="booking-ticket-method">
                <span>Método</span>
                <strong>{reservaConfirmada.plataformaPago}</strong>
              </div>

            </article>

            <div className="booking-confirmation-actions">
              <button
                type="button"
                className="booking-primary-button"
                onClick={descargarComprobante}
              >
                <Download size={15} />
                Descargar comprobante
              </button>

              <button
                type="button"
                className="booking-secondary-button"
                onClick={volverAReservar}
              >
                <ArrowLeft size={15} />
                Hacer otra reserva
              </button>
            </div>

            <p className="booking-contact-note">
              ¿Necesitas modificar tu reserva?
              Contáctanos al +51 954 302 181
            </p>

          </section>
        )}

      </main>

      <Footer />
    </div>
  );
}
