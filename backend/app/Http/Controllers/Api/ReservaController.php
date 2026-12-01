<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Reserva;
use App\Models\Mesa;
use App\Models\Cliente;
use App\Events\ReservaActualizada;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Support\Str;

class ReservaController extends Controller
{
    public function publicAvailability(Request $request)
    {
        $datos = $request->validate([
            'fecha' => ['required', 'date'],
        ]);

        return response()->json(
            Reserva::whereDate('fecha', $datos['fecha'])
                ->whereNotIn('estado', ['Cancelada', 'Terminada', 'No asistio'])
                ->get(['fecha', 'hora_reserva', 'turno', 'estado', 'mesa_numero'])
        );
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

        if (!$reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.'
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
            'sede' => 'sometimes|required|string|max:60',
            'fecha' => 'required|date',
            'hora_reserva' => 'nullable|date_format:H:i',
            'turno' => 'required|string|max:20',
            'personas' => 'required|integer|min:1',
            'duracion' => 'sometimes|integer|min:1',
            'mesa_numero' => 'nullable|string|max:10',
            'comentarios' => 'nullable|string',
            'plataforma_pago' => 'nullable|string|max:40',
        ]);

        $datos['estado'] = 'Pendiente';
        $datos['pago_estado'] = 'Simulado';
        $datos['importe'] = 0;
        $datos['garantia'] = 0;
        $datos['origen'] = 'Web';

        // Generar código automáticamente si no se proporciona
        if (empty($datos['codigo'])) {
            do {
                $codigo = 'MPP-' . strtoupper(Str::random(8));
            } while (Reserva::where('codigo', $codigo)->exists());

            $datos['codigo'] = $codigo;
        }

        // Obtener el número de la mesa seleccionada
        if (!empty($datos['mesa_id'])) {
            $mesa = Mesa::findOrFail($datos['mesa_id']);

            $datos['mesa_numero'] = $mesa->numero;
        }

        $reserva = DB::transaction(function () use ($datos) {
            if (empty($datos['cliente_id']) && !empty($datos['dni'])) {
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
            'reserva' => $reserva->load('mesa')
        ], 201);
    }

    // Actualizar una reserva
    public function update(Request $request, string $id)
    {
        $reserva = Reserva::find($id);

        if (!$reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.'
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
                Rule::unique('reservas', 'codigo')->ignore($reserva->id)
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
            'duracion' => 'sometimes|integer|min:1',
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
                    'No asistio'
                ])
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
                    'Simulado'
                ])
            ],
            'origen' => [
                'sometimes',
                Rule::in(['Web', 'Telefono', 'Presencial', 'Admin'])
            ],
        ]);

        // Identificar la mesa asignada
        $mesaAsignada = null;

        if (array_key_exists('mesa_id', $datos)) {
            if ($datos['mesa_id'] === null) {
                $datos['mesa_numero'] = null;
            } else {
                $mesaAsignada = Mesa::findOrFail($datos['mesa_id']);
                $datos['mesa_numero'] = $mesaAsignada->numero;
            }
        } elseif ($reserva->mesa_id) {
            $mesaAsignada = Mesa::find($reserva->mesa_id);
        }

        // Actualizar la reserva una sola vez
        $reserva->update($datos);

        // Obtener datos actualizados
        $personasActualizadas = $reserva->fresh();

        // Notificar a los módulos conectados
        $personasActualizadas->load('mesa');
        event(new ReservaActualizada($personasActualizadas, 'actualizada'));

        // Comprobar capacidad de la mesa sin bloquear la actualización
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
            'reserva' => $personasActualizadas->load('mesa')
        ]);
    }

    // Eliminar una reserva
    public function destroy(string $id)
    {
        $reserva = Reserva::find($id);

        if (!$reserva) {
            return response()->json([
                'mensaje' => 'Reserva no encontrada.'
            ], 404);
        }

        // Eliminar la reserva
$reserva->delete();

// Notificar a los módulos conectados
event(new ReservaActualizada(['id' => $id], 'eliminada'));

return response()->json([
            'mensaje' => 'Reserva eliminada correctamente.'
        ]);
    }
}