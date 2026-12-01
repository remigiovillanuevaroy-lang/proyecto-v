import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import Swal from 'sweetalert2';
import Reservas from '../pages/Reservas';

const testRunner = typeof jest !== 'undefined' ? jest : vi;

async function submitNoAvailability() {
  render(
    <MemoryRouter>
      <Reservas />
    </MemoryRouter>
  );

  await userEvent.type(screen.getByLabelText('DNI / Documento'), '12345678');
  await userEvent.type(screen.getByLabelText('Nombre completo'), 'Cliente Prueba');
  await userEvent.type(screen.getByLabelText('Correo electrónico'), 'cliente@example.com');
  await userEvent.type(screen.getByLabelText('Teléfono'), '912345678');
  await userEvent.click(screen.getByRole('button', { name: 'Continuar con la reserva' }));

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
        json: async () => [{
          id: 1,
          numero: '01',
          capacidad: 2,
          estado: 'Libre',
          habilitada: true
        }]
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => []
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

  it('usa colores legibles en modo oscuro y elimina el aviso duplicado', async () => {
    window.matchMedia = () => ({ matches: true });
    await submitNoAvailability();

    await waitFor(() => {
      expect(alertaSpy).toHaveBeenCalledWith(expect.objectContaining({
        icon: 'warning',
        title: 'No hay disponibilidad',
        text: 'No hay una mesa disponible para esa cantidad de personas y horario. Prueba otro horario o una cantidad menor.',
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
    await submitNoAvailability();

    expect(alertaSpy).toHaveBeenCalledWith(expect.objectContaining({
      background: '#fffaf1',
      color: '#30271b',
      customClass: expect.objectContaining({
        popup: expect.stringContaining('booking-alert-light')
      })
    }));
  });
});
