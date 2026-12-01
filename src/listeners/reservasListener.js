
import echo from '../echo';

export function iniciarEscuchaReservas() {
  console.log('Iniciando escucha del canal reservas...');

  const channel = echo.channel('reservas');

  channel.subscribed(() => {
    console.log('CONEXIÓN EXITOSA: suscrito al canal reservas');
  });

  channel.error((error) => {
    console.error('Error al suscribirse al canal reservas:', error);
  });

  channel.listen('.reserva.actualizada', (evento) => {
    console.log('Evento de reserva recibido:', evento);

    window.dispatchEvent(
      new CustomEvent('reservas:actualizada', {
        detail: evento,
      })
    );
  });

  return () => {
    channel.stopListening('.reserva.actualizada');
    echo.leave('reservas');
    console.log('Escucha de reservas detenida');
  };
}
