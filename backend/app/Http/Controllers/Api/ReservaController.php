<?php

namespace App\Http\Controllers\Api;

use App\Events\ReservaActualizada;
use App\Http\Controllers\Controller;
use App\Models\CierreLocal;
use App\Models\Cliente;
use App\Models\Mesa;
use App\Models\Reserva;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ReservaController extends Controller
{
    private const RESTAURANT_TIMEZONE = 'America/Lima';

    private const PUBLIC_BOOKING_SLOTS = [
        ['hora' => '13:00', 'turno' => 'Almuerzo'],
        ['hora' => '14:30', 'turno' => 'Almuerzo'],
        ['hora' => '19:00', 'turno' => 'Cena'],
        ['hora' => '20:00', 'turno' => 'Cena'],
        ['hora' => '20:30', 'turno' => 'Cena'],
        ['hora' => '22:00', 'turno' => 'Cena'],
    ];

    private const RESERVATION_DURATION = 105;

    private const INACTIVE_RESERVATION_STATES = [
        'Cancelada',
        'Terminada',
        'No asistio',
    ];

    public function publicAvailability(Request $request)
    {
        $datos = $request->validate([
            'fecha' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:'.Carbon::today(self::RESTAURANT_TIMEZONE)->toDateString(),
            ],
            'sede' => ['required', 'string', 'max:60'],
            'personas' => ['required', 'integer', 'min:1', 'max:20'],
        ]);

        $cierres = $this->cierresPublicosPorSede($datos['fecha'], $datos['sede']);
        $horarios = [];
        $ahora = Carbon::now(self::RESTAURANT_TIMEZONE);

        foreach (self::PUBLIC_BOOKING_SLOTS as $horario) {
            if (
                $datos['fecha'] === $ahora->toDateString() &&
                $horario['hora'] <= $ahora->format('H:i')
            ) {
                continue;
            }

            if ($this->overlapsAnyClosure($horario['hora'], self::RESERVATION_DURATION, $cierres)) {
                continue;
            }

            $mesasDisponibles = $this->availableTables(
                $datos['fecha'],
                $datos['sede'],
                $horario['hora'],
                self::RESERVATION_DURATION
            )->filter(
                fn (Mesa $mesa) => $mesa->capacidad >= (int) $datos['personas']
            )->values();

            if ($mesasDisponibles->isEmpty()) {
                continue;
            }

            $mesa = $mesasDisponibles->first();
            $horarios[] = [
                'hora' => $horario['hora'],
                'turno' => $horario['turno'],
                'mesas_disponibles' => $mesasDisponibles->count(),
                'mesa' => [
                    'id' => $mesa->id,
                    'numero' => $mesa->numero,
                    'capacidad' => $mesa->capacidad,
                ],
            ];
        }

        return response()->json([
            'fecha' => $datos['fecha'],
            'sede' => $datos['sede'],
            'personas' => (int) $datos['personas'],
            'cerrado' => $cierres->isNotEmpty() && $horarios === [],
            'horarios' => $horarios,
        ]);
    }

    // Consultar todas las reservas
    public function index()
    {
        return response()->json(
            Reserva::with('mesa')
                ->orderByDesc('fecha')
                ->orderByDesc('hora_reserva')
                ->get()
        );
    }

    // Consultar una reserva
    public function show(string $id)
    {
        $reserva = Reserva::with('mesa')->find($id);

        if (! $reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.',
            ], 404);
        }

        return response()->json($reserva);
    }

    // Registrar una reserva
    public function store(Request $request)
    {
        $datos = $request->validate([
            'cliente_id' => 'nullable|exists:clientes,id',
            'mesa_id' => 'nullable|exists:mesas,id',
            'codigo' => 'nullable|string|max:30|unique:reservas,codigo',
            'dni' => 'nullable|string|max:20',
            'nombre' => 'required|string|max:120',
            'correo' => 'nullable|email|max:120',
            'telefono' => 'nullable|string|max:25',
            'sede' => 'required|string|max:60',
            'fecha' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:'.Carbon::today(self::RESTAURANT_TIMEZONE)->toDateString(),
            ],
            'hora_reserva' => 'required|date_format:H:i',
            'turno' => 'required|string|max:20',
            'personas' => 'required|integer|min:1|max:20',
            'duracion' => 'sometimes|integer|min:30|max:240',
            'mesa_numero' => 'nullable|string|max:10',
            'comentarios' => 'nullable|string',
            'plataforma_pago' => 'nullable|string|max:40',
        ]);

        $datos['duracion'] = $datos['duracion'] ?? self::RESERVATION_DURATION;
        $datos['estado'] = 'Pendiente';
        $datos['pago_estado'] = 'Simulado';
        $datos['importe'] = 0;
        $datos['garantia'] = 0;
        $datos['origen'] = 'Web';

        // Generar código automáticamente si no se proporciona
        if (empty($datos['codigo'])) {
            do {
                $codigo = 'MPP-'.strtoupper(Str::random(8));
            } while (Reserva::where('codigo', $codigo)->exists());

            $datos['codigo'] = $codigo;
        }

        if ($this->esHorarioPasado($datos['fecha'], $datos['hora_reserva'])) {
            throw ValidationException::withMessages([
                'hora_reserva' => 'Elige un horario futuro para registrar la reserva.',
            ]);
        }

        $reserva = DB::transaction(function () use ($datos) {
            if ($this->overlapsAnyClosure(
                $datos['hora_reserva'],
                (int) ($datos['duracion'] ?? self::RESERVATION_DURATION),
                $this->cierresPublicosPorSede($datos['fecha'], $datos['sede'])
            )) {
                throw ValidationException::withMessages([
                    'hora_reserva' => 'El local está cerrado durante ese horario. Elige otra fecha u hora.',
                ]);
            }

            $mesasDisponibles = $this->availableTables(
                $datos['fecha'],
                $datos['sede'],
                $datos['hora_reserva'],
                (int) ($datos['duracion'] ?? self::RESERVATION_DURATION),
                null,
                true
            )->filter(
                fn (Mesa $mesa) => $mesa->capacidad >= (int) $datos['personas']
            )->values();

            $mesa = ! empty($datos['mesa_id'])
                ? $mesasDisponibles->firstWhere('id', (int) $datos['mesa_id'])
                : null;
            $mesa = $mesa ?: $mesasDisponibles->first();

            if (! $mesa) {
                throw ValidationException::withMessages([
                    'hora_reserva' => 'Ese horario acaba de ocuparse o no hay una mesa disponible para esa cantidad de personas.',
                ]);
            }

            $datos['mesa_id'] = $mesa->id;
            $datos['mesa_numero'] = $mesa->numero;

            if (empty($datos['cliente_id']) && ! empty($datos['dni'])) {
                $cliente = Cliente::updateOrCreate(
                    ['dni' => $datos['dni']],
                    [
                        'nombre' => $datos['nombre'],
                        'correo' => $datos['correo'] ?? null,
                        'telefono' => $datos['telefono'] ?? null,
                    ]
                );
                $datos['cliente_id'] = $cliente->id;
            }

            return Reserva::create($datos);
        });

        // Notificar a los módulos conectados
        $reserva->load('mesa');
        event(new ReservaActualizada($reserva, 'creada'));

        return response()->json([
            'mensaje' => 'Reserva registrada correctamente.',
            'reserva' => $reserva->load('mesa'),
        ], 201);
    }

    // Actualizar una reserva
    public function update(Request $request, string $id)
    {
        $reserva = Reserva::find($id);

        if (! $reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.',
            ], 404);
        }

        $datos = $request->validate([
            'cliente_id' => 'sometimes|nullable|exists:clientes,id',
            'mesa_id' => 'sometimes|nullable|exists:mesas,id',
            'codigo' => [
                'sometimes',
                'required',
                'string',
                'max:30',
                Rule::unique('reservas', 'codigo')->ignore($reserva->id),
            ],
            'dni' => 'sometimes|nullable|string|max:20',
            'nombre' => 'sometimes|required|string|max:120',
            'correo' => 'sometimes|nullable|email|max:120',
            'telefono' => 'sometimes|nullable|string|max:25',
            'sede' => 'sometimes|required|string|max:60',
            'fecha' => 'sometimes|required|date',
            'hora_reserva' => 'sometimes|nullable|date_format:H:i',
            'turno' => 'sometimes|required|string|max:20',
            'personas' => 'sometimes|required|integer|min:1',
            'duracion' => 'sometimes|integer|min:30|max:240',
            'mesa_numero' => 'sometimes|nullable|string|max:10',
            'comentarios' => 'sometimes|nullable|string',
            'estado' => [
                'sometimes',
                Rule::in([
                    'Pendiente',
                    'Confirmada',
                    'Sentado',
                    'Por cobrar',
                    'Terminada',
                    'Cancelada',
                    'No asistio',
                ]),
            ],
            'plataforma_pago' => 'sometimes|nullable|string|max:40',
            'datos_pago' => 'sometimes|nullable|array',
            'importe' => 'sometimes|numeric|min:0',
            'garantia' => 'sometimes|numeric|min:0',
            'pago_estado' => [
                'sometimes',
                Rule::in([
                    'Pendiente',
                    'Pendiente de verificacion',
                    'Pagado',
                    'Rechazado',
                    'Reembolsado',
                    'Simulado',
                ]),
            ],
            'origen' => [
                'sometimes',
                Rule::in(['Web', 'Telefono', 'Presencial', 'Admin']),
            ],
        ]);

        $personasActualizadas = DB::transaction(function () use ($reserva, $datos) {
            $reservaActual = Reserva::whereKey($reserva->id)
                ->lockForUpdate()
                ->firstOrFail();
            $estado = $datos['estado'] ?? $reservaActual->estado;
            $camposAgenda = [
                'mesa_id',
                'fecha',
                'hora_reserva',
                'turno',
                'personas',
                'duracion',
                'sede',
                'estado',
            ];
            $cambioAgenda = count(array_intersect(array_keys($datos), $camposAgenda)) > 0;
            $mesaAsignada = null;

            if (
                $cambioAgenda &&
                ! in_array($estado, self::INACTIVE_RESERVATION_STATES, true)
            ) {
                $fecha = (string) ($datos['fecha'] ?? $reservaActual->fecha);
                $hora = $datos['hora_reserva']
                    ?? $reservaActual->hora_reserva
                    ?? $reservaActual->turno;
                $sede = $datos['sede'] ?? $reservaActual->sede;
                $personas = (int) ($datos['personas'] ?? $reservaActual->personas);
                $duracion = (int) ($datos['duracion'] ?? $reservaActual->duracion);
                $cierres = $this->cierresPublicosPorSede($fecha, $sede);

                if ($this->overlapsAnyClosure($hora, $duracion, $cierres)) {
                    throw ValidationException::withMessages([
                        'hora_reserva' => 'El local está cerrado durante ese horario.',
                    ]);
                }

                $mesasDisponibles = $this->availableTables(
                    $fecha,
                    $sede,
                    $hora,
                    $duracion,
                    $reservaActual->id,
                    true
                )->filter(
                    fn (Mesa $mesa) => $mesa->capacidad >= $personas
                )->values();

                if (array_key_exists('mesa_id', $datos) && $datos['mesa_id'] === null) {
                    if ($mesasDisponibles->isEmpty()) {
                        throw ValidationException::withMessages([
                            'mesa_id' => 'No hay mesas disponibles para esa fecha, horario y cantidad de personas.',
                        ]);
                    }

                    $datos['mesa_numero'] = null;
                } else {
                    $mesaId = $datos['mesa_id'] ?? $reservaActual->mesa_id;
                    $mesaAsignada = $mesaId
                        ? $mesasDisponibles->firstWhere('id', (int) $mesaId)
                        : $mesasDisponibles->first();

                    if (! $mesaAsignada) {
                        throw ValidationException::withMessages([
                            'mesa_id' => 'La mesa ya no está disponible, no pertenece a esa sede o no tiene capacidad suficiente.',
                        ]);
                    }

                    $datos['mesa_id'] = $mesaAsignada->id;
                    $datos['mesa_numero'] = $mesaAsignada->numero;
                }
            } elseif (array_key_exists('mesa_id', $datos)) {
                $mesaAsignada = $datos['mesa_id']
                    ? Mesa::findOrFail($datos['mesa_id'])
                    : null;
                $datos['mesa_numero'] = $mesaAsignada?->numero;
            }

            $reservaActual->update($datos);

            return $reservaActual->fresh()->load('mesa');
        });

        // Notificar a los módulos conectados
        event(new ReservaActualizada($personasActualizadas, 'actualizada'));

        $mesaAsignada = $personasActualizadas->mesa;
        $avisoCapacidad = null;

        if (
            $mesaAsignada &&
            $personasActualizadas->personas > $mesaAsignada->capacidad
        ) {
            $avisoCapacidad = "La reserva tiene {$personasActualizadas->personas} personas, pero la mesa {$mesaAsignada->numero} tiene capacidad para {$mesaAsignada->capacidad}. Se recomienda asignar una mesa más grande.";
        }

        return response()->json([
            'mensaje' => 'Reserva actualizada correctamente.',
            'aviso_capacidad' => $avisoCapacidad,
            'reserva' => $personasActualizadas->load('mesa'),
        ]);
    }

    // Eliminar una reserva
    public function destroy(string $id)
    {
        $reserva = Reserva::find($id);

        if (! $reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.',
            ], 404);
        }

        // Eliminar la reserva
        $reserva->delete();

        // Notificar a los módulos conectados
        event(new ReservaActualizada(['id' => $id], 'eliminada'));

        return response()->json([
            'mensaje' => 'Reserva eliminada correctamente.',
        ]);
    }

    private function availableTables(
        string $fecha,
        string $sede,
        string $hora,
        int $duracion,
        ?int $excludeReservationId = null,
        bool $lock = false
    ) {
        $mesasQuery = Mesa::where('sede', $sede)
            ->where('habilitada', true)
            ->where('estado', '!=', 'Fuera de servicio')
            ->orderBy('capacidad')
            ->orderBy('numero');

        if ($lock) {
            $mesasQuery->lockForUpdate();
        }

        $mesas = $mesasQuery->get();

        if ($mesas->isEmpty()) {
            return collect();
        }

        $reservasQuery = Reserva::whereDate('fecha', $fecha)
            ->whereNotIn('estado', self::INACTIVE_RESERVATION_STATES)
            ->where(function ($query) use ($mesas, $sede) {
                $query->whereIn('mesa_id', $mesas->pluck('id'))
                    ->orWhere(function ($query) use ($sede) {
                        $query->whereNull('mesa_id')
                            ->where('sede', $sede);
                    });
            });

        if ($excludeReservationId !== null) {
            $reservasQuery->where('id', '!=', $excludeReservationId);
        }

        $reservas = $reservasQuery->get([
            'id',
            'mesa_id',
            'mesa_numero',
            'sede',
            'hora_reserva',
            'turno',
            'duracion',
            'personas',
        ]);

        $horaInicio = $this->normalizarHora($hora);
        if (! $horaInicio) {
            return collect();
        }

        $mesasOcupadas = [];
        $reservasSinMesa = [];

        foreach ($reservas as $reserva) {
            if (! $this->reservaSeCruza($reserva, $horaInicio, $duracion)) {
                continue;
            }

            if ($reserva->mesa_id) {
                $mesasOcupadas[] = (int) $reserva->mesa_id;

                continue;
            }

            if ($reserva->mesa_numero) {
                $mesa = $mesas->first(
                    fn (Mesa $item) => (string) $item->numero === (string) $reserva->mesa_numero
                );

                if ($mesa) {
                    $mesasOcupadas[] = (int) $mesa->id;
                }

                continue;
            }

            $reservasSinMesa[] = $reserva;
        }

        $disponibles = $mesas
            ->reject(fn (Mesa $mesa) => in_array((int) $mesa->id, $mesasOcupadas, true))
            ->values();

        usort(
            $reservasSinMesa,
            fn (Reserva $a, Reserva $b) => (int) $b->personas <=> (int) $a->personas
        );

        foreach ($reservasSinMesa as $reserva) {
            $indiceMesa = $disponibles->search(
                fn (Mesa $mesa) => $mesa->capacidad >= (int) $reserva->personas
            );

            if ($indiceMesa === false) {
                return collect();
            }

            $disponibles->forget($indiceMesa);
        }

        return $disponibles->values();
    }

    private function overlapsAnyClosure(string $hora, int $duracion, $cierres): bool
    {
        $hora = $this->normalizarHora($hora);

        if (! $hora) {
            return true;
        }

        foreach ($cierres as $cierre) {
            $desde = $this->normalizarHora($cierre->desde);
            $hasta = $this->normalizarHora($cierre->hasta);

            if (! $desde || ! $hasta) {
                return true;
            }

            $inicioReserva = Carbon::createFromFormat('H:i', $hora, self::RESTAURANT_TIMEZONE);
            $finReserva = $inicioReserva->copy()->addMinutes($duracion);
            $inicioCierre = Carbon::createFromFormat('H:i', $desde, self::RESTAURANT_TIMEZONE);
            $finCierre = Carbon::createFromFormat('H:i', $hasta, self::RESTAURANT_TIMEZONE);

            if ($inicioReserva->lt($finCierre) && $finReserva->gt($inicioCierre)) {
                return true;
            }
        }

        return false;
    }

    private function reservaSeCruza(Reserva $reserva, string $hora, int $duracion): bool
    {
        $horaReserva = $this->normalizarHora(
            $reserva->hora_reserva ?: $reserva->turno
        );

        if (! $horaReserva) {
            return true;
        }

        $inicioReservaNueva = Carbon::createFromFormat('H:i', $hora, self::RESTAURANT_TIMEZONE);
        $finReservaNueva = $inicioReservaNueva->copy()->addMinutes($duracion);
        $inicioReservaExistente = Carbon::createFromFormat('H:i', $horaReserva, self::RESTAURANT_TIMEZONE);
        $finReservaExistente = $inicioReservaExistente
            ->copy()
            ->addMinutes((int) ($reserva->duracion ?: self::RESERVATION_DURATION));

        return $inicioReservaNueva->lt($finReservaExistente)
            && $finReservaNueva->gt($inicioReservaExistente);
    }

    private function normalizarHora($hora): ?string
    {
        $hora = substr(trim((string) $hora), 0, 5);

        return preg_match('/^\d{2}:\d{2}$/', $hora) === 1 ? $hora : null;
    }

    private function esHorarioPasado(string $fecha, string $hora): bool
    {
        $ahora = Carbon::now(self::RESTAURANT_TIMEZONE);

        return $fecha < $ahora->toDateString()
            || ($fecha === $ahora->toDateString() && $hora <= $ahora->format('H:i'));
    }

    private function cierresPublicosPorSede(string $fecha, string $sede)
    {
        return CierreLocal::whereDate('fecha', $fecha)
            ->where('estado', 'Cerrado')
            ->where('cierra_publico', true)
            ->where(function ($query) use ($sede) {
                $query->whereNull('sede')->orWhere('sede', $sede);
            })
            ->get(['desde', 'hasta']);
    }
}
