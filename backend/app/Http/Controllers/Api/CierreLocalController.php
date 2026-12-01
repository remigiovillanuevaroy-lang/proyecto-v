<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CierreLocal;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CierreLocalController extends Controller
{
    public function publicIndex()
    {
        return response()->json(
            CierreLocal::where('cierra_publico', true)
                ->orderBy('fecha')
                ->get(['fecha', 'desde', 'hasta', 'cierra_publico', 'estado'])
        );
    }

    // Consultar todos los cierres y reservas de local
    public function index()
    {
        return response()->json(
            CierreLocal::orderBy('fecha')->get()
        );
    }

    // Consultar un registro
    public function show(string $id)
    {
        $cierre = CierreLocal::find($id);

        if (!$cierre) {
            return response()->json([
                'mensaje' => 'Registro no encontrado.'
            ], 404);
        }

        return response()->json($cierre);
    }

    // Registrar un cierre o reserva de local
    public function store(Request $request)
    {
        $datos = $request->validate([
            'fecha' => 'required|date',
            'nombre' => 'required|string|max:120',
            'personas' => 'required|integer|min:1',
            'motivo' => 'required|string|max:150',
            'desde' => 'required|date_format:H:i',
            'hasta' => 'required|date_format:H:i|after:desde',
            'anticipo' => 'nullable|numeric|min:0',
            'cierra_publico' => 'sometimes|boolean',
            'estado' => [
                'sometimes',
                Rule::in(['Cerrado', 'Abierto', 'Cancelado'])
            ],
        ]);

        // Evitar duplicar registros para una misma fecha
        if (CierreLocal::where('fecha', $datos['fecha'])
            ->whereIn('estado', ['Cerrado', 'Abierto'])
            ->exists()) {
            return response()->json([
                'mensaje' => 'Ya existe un registro para esa fecha.'
            ], 422);
        }

        $cierre = CierreLocal::create($datos);

        return response()->json([
            'mensaje' => 'Registro del local creado correctamente.',
            'cierre' => $cierre
        ], 201);
    }

    // Actualizar un cierre o reserva
    public function update(Request $request, string $id)
    {
        $cierre = CierreLocal::find($id);

        if (!$cierre) {
            return response()->json([
                'mensaje' => 'Registro no encontrado.'
            ], 404);
        }

        $datos = $request->validate([
            'fecha' => 'sometimes|required|date',
            'nombre' => 'sometimes|required|string|max:120',
            'personas' => 'sometimes|required|integer|min:1',
            'motivo' => 'sometimes|required|string|max:150',
            'desde' => 'sometimes|required|date_format:H:i',
            'hasta' => 'sometimes|required|date_format:H:i|after:desde',
            'anticipo' => 'sometimes|nullable|numeric|min:0',
            'cierra_publico' => 'sometimes|boolean',
            'estado' => [
                'sometimes',
                Rule::in(['Cerrado', 'Abierto', 'Cancelado'])
            ],
        ]);

        $fecha = $datos['fecha'] ?? $cierre->fecha->format('Y-m-d');

        if (isset($datos['fecha']) && CierreLocal::whereDate('fecha', $fecha)
            ->where('id', '!=', $cierre->id)
            ->whereIn('estado', ['Cerrado', 'Abierto'])
            ->exists()) {
            return response()->json([
                'mensaje' => 'Ya existe otro registro para esa fecha.'
            ], 422);
        }

        $cierre->update($datos);

        return response()->json([
            'mensaje' => 'Registro actualizado correctamente.',
            'cierre' => $cierre->fresh()
        ]);
    }

    // Eliminar un registro
    public function destroy(string $id)
    {
        $cierre = CierreLocal::find($id);

        if (!$cierre) {
            return response()->json([
                'mensaje' => 'Registro no encontrado.'
            ], 404);
        }

        $cierre->delete();

        return response()->json([
            'mensaje' => 'Registro eliminado correctamente.'
        ]);
    }
}
