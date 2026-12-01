<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Reclamacion;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ReclamacionController extends Controller
{
    public function index()
    {
        return response()->json(
            Reclamacion::where('archivada', false)->orderByDesc('created_at')->get()
        );
    }

    public function store(Request $request)
    {
        $datos = $request->validate([
            'tipo' => ['required', Rule::in(['Reclamo', 'Queja', 'Sugerencia'])],
            'fecha_suceso' => 'required|date|before_or_equal:today',
            'nombre' => 'required|string|min:3|max:120',
            'codigo_cliente' => 'nullable|string|max:20',
            'tipo_doc' => 'required|string|max:20',
            'dni' => 'required|string|min:5|max:20',
            'telefono' => 'nullable|string|max:25',
            'correo' => 'required|email|max:150',
            'sede' => 'required|string|max:60',
            'mesa_comanda' => 'nullable|string|max:30',
            'monto' => 'nullable|numeric|min:0|max:1000000',
            'asunto' => 'required|string|min:3|max:100',
            'detalle' => 'required|string|min:20|max:2000',
            'peticion' => 'nullable|string|max:250',
        ]);

        $reclamacion = Reclamacion::create(array_merge($datos, [
            'codigo' => 'TMP-' . strtoupper(Str::random(12)),
            'estado' => 'Pendiente',
        ]));
        $reclamacion->update([
            'codigo' => 'REC-' . now()->format('Y') . '-' . str_pad((string) $reclamacion->id, 6, '0', STR_PAD_LEFT),
        ]);

        return response()->json([
            'mensaje' => 'Solicitud registrada correctamente.',
            'reclamacion' => $reclamacion->fresh(),
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $reclamacion = Reclamacion::where('archivada', false)->findOrFail($id);
        $datos = $request->validate([
            'estado' => ['required', Rule::in(['Pendiente', 'En Proceso', 'Atendido'])],
        ]);
        $reclamacion->update($datos);

        return response()->json($reclamacion->fresh());
    }

    public function destroy(string $id)
    {
        $reclamacion = Reclamacion::where('archivada', false)->findOrFail($id);
        $reclamacion->update(['archivada' => true]);

        return response()->json(['mensaje' => 'Reporte archivado.']);
    }
}
