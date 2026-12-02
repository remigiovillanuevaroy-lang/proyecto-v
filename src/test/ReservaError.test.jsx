import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Swal from 'sweetalert2';
import Reservas from '../pages/Reservas';

const testRunner = typeof jest !== 'undefined' ? jest : vi;

async function submitReservationThatBecameUnavailable() {
  render(
    <MemoryRouter>
      <Reservas />
    </MemoryRouter>
  );

  await screen.findByRole('button', { name: /19:00/ });
  await userEvent.type(screen.getByLabelText('DNI / Documento'), '12345678');
  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Cliente Prueba');
  await userEvent.type(screen.getByLabelText('Correo electrónico'), 'cliente@example.com');
  await userEvent.type(screen.getByLabelText('Teléfono'), '912345678');
  await userEvent.click(screen.getByRole('button', { name: 'Continuar con la reserva' }));
  await screen.findByRole('heading', { name: 'Confirma tu reserva' });
  await userEvent.click(screen.getByRole('checkbox', {
    name: 'Acepto las políticas de privacidad y cancelación.'
  }));
  await userEvent.click(screen.getByRole('button', {
    name: /Confirmar garantía/
  }));

  await waitFor(() => expect(Swal.fire).toHaveBeenCalled());
}

describe('Avisos de error en reservas', () => {
  let alertaSpy;
  let matchMediaOriginal;

  beforeEach(() => {
    matchMediaOriginal = window.matchMedia;
    alertaSpy = testRunner.spyOn(Swal, 'fire').mockResolvedValue({});
    global.fetch = testRunner.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          horarios: [{
            hora: '19:00',
            turno: 'Cena',
            mesas_disponibles: 1,
            mesa: { id: 1, numero: '01', capacidad: 4 }
          }]
        })
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({
          errors: { hora_reserva: ['Ese horario ya no está disponible.'] }
        })
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ horarios: [] })
      });
  });

  afterEach(() => {
    cleanup();
    delete global.fetch;
    if (matchMediaOriginal) {
      window.matchMedia = matchMediaOriginal;
    } else {
      delete window.matchMedia;
    }
    alertaSpy.mockRestore();
  });

  it('avisa cuando el servidor detecta que el horario se ocupó antes de confirmar', async () => {
    window.matchMedia = () => ({ matches: true });
    await submitReservationThatBecameUnavailable();

    await waitFor(() => {
      expect(alertaSpy).toHaveBeenCalledWith(expect.objectContaining({
        icon: 'warning',
        title: 'No hay disponibilidad',
        text: 'Ese horario ya no está disponible.',
        confirmButtonText: 'Entendido',
        background: '#1c1814',
        color: '#f5f0e8',
        customClass: expect.objectContaining({
          popup: expect.stringContaining('booking-alert-dark')
        })
      }));
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledTimes(3);
  });

  it('usa un fondo claro con texto oscuro en modo claro', async () => {
    window.matchMedia = () => ({ matches: false });
    await submitReservationThatBecameUnavailable();

    expect(alertaSpy).toHaveBeenCalledWith(expect.objectContaining({
      background: '#fffaf1',
      color: '#30271b',
      customClass: expect.objectContaining({
        popup: expect.stringContaining('booking-alert-light')
      })
    }));
  });

  it('muestra en cuadros solo los horarios que devuelve como disponibles la API', async () => {
    global.fetch = testRunner.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        horarios: [{
          hora: '19:00',
          turno: 'Cena',
          mesas_disponibles: 2,
          mesa: { id: 1, numero: '01', capacidad: 4 }
        }]
      })
    });

    render(
      <MemoryRouter>
        <Reservas />
      </MemoryRouter>
    );

    expect(await screen.findByRole('button', { name: /19:00/ })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Hora' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /20:30/ })).not.toBeInTheDocument();
  });
});
