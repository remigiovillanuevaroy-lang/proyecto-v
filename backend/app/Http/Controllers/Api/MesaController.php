<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Mesa;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class MesaController extends Controller
{
    // Consultar todas las mesas
    public function index()
    {
        return response()->json(
            Mesa::orderBy('numero')->get()
        );
    }

    // Consultar una mesa
    public function show(string $id)
    {
        $mesa = Mesa::find($id);

        if (! $mesa) {
            return response()->json([
                'mensaje' => 'Mesa no encontrada.',
            ], 404);
        }

        return response()->json($mesa);
    }

    // Registrar una mesa
    public function store(Request $request)
    {
        $datos = $request->validate([
            'numero' => 'required|string|max:10|unique:mesas,numero',
            'sede' => 'sometimes|required|string|max:60',
            'capacidad' => 'required|integer|min:1',
            'zona' => 'required|string|max:50',
            'estado' => [
                'sometimes',
                Rule::in(['Libre', 'Ocupada', 'Reservada', 'Fuera de servicio']),
            ],
            'motivo' => 'nullable|string|max:200',
            'habilitada' => 'sometimes|boolean',
        ]);

        $mesa = Mesa::create($datos);

        return response()->json([
            'mensaje' => 'Mesa registrada correctamente.',
            'mesa' => $mesa,
        ], 201);
    }

    // Actualizar una mesa
    public function update(Request $request, string $id)
    {
        $mesa = Mesa::find($id);

        if (! $mesa) {
            return response()->json([
                'mensaje' => 'Mesa no encontrada.',
            ], 404);
        }

        $datos = $request->validate([
            'numero' => [
                'sometimes',
                'required',
                'string',
                'max:10',
                Rule::unique('mesas', 'numero')->ignore($mesa->id),
            ],
            'sede' => 'sometimes|required|string|max:60',
            'capacidad' => 'sometimes|required|integer|min:1',
            'zona' => 'sometimes|required|string|max:50',
            'estado' => [
                'sometimes',
                Rule::in(['Libre', 'Ocupada', 'Reservada', 'Fuera de servicio']),
            ],
            'motivo' => 'nullable|string|max:200',
            'habilitada' => 'sometimes|boolean',
        ]);

        if (
            ($datos['estado'] ?? null) === 'Libre' &&
            $mesa->comandas()->where('estado', 'Abierta')->exists()
        ) {
            return response()->json([
                'mensaje' => 'No se puede liberar una mesa mientras tenga una comanda abierta.',
            ], 422);
        }

        $mesa->update($datos);

        return response()->json([
            'mensaje' => 'Mesa actualizada correctamente.',
            'mesa' => $mesa->fresh(),
        ]);
    }

    // Eliminar una mesa
    public function destroy(string $id)
    {
        $mesa = Mesa::find($id);

        if (! $mesa) {
            return response()->json([
                'mensaje' => 'Mesa no encontrada.',
            ], 404);
        }

        if ($mesa->reservas()->exists()) {
            return response()->json([
                'mensaje' => 'No se puede eliminar esta mesa porque tiene reservas asociadas.',
            ], 422);
        }

        if ($mesa->comandas()->where('estado', 'Abierta')->exists()) {
            return response()->json([
                'mensaje' => 'No se puede eliminar una mesa mientras tenga una comanda abierta.',
            ], 422);
        }

        $mesa->delete();

        return response()->json([
            'mensaje' => 'Mesa eliminada correctamente.',
        ]);
    }
}
