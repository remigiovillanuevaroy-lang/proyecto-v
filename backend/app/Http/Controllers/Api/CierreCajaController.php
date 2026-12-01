<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CierreCaja;
use App\Models\Comanda;
use Illuminate\Http\Request;

class CierreCajaController extends Controller
{
    public function index(Request $request)
    {
        $query = CierreCaja::orderByDesc('fecha')->orderByDesc('id');

        if ($request->filled('fecha')) {
            $query->whereDate('fecha', $request->date('fecha'));
        }

        return response()->json($query->get());
    }

    public function store(Request $request)
    {
        $datos = $request->validate([
            'fecha' => 'sometimes|date',
            'turno' => 'sometimes|string|max:40',
            'apertura' => 'required|numeric|min:0',
            'egresos' => 'sometimes|numeric|min:0',
            'saldo_real' => 'nullable|numeric|min:0',
        ]);

        $fecha = $datos['fecha'] ?? now()->toDateString();
        $ingresos = (float) Comanda::where('estado', 'Pagada')
            ->whereDate('pagado_at', $fecha)
            ->sum('total');
        $ingresosEfectivo = (float) Comanda::where('estado', 'Pagada')
            ->where('metodo_pago', 'Efectivo')
            ->whereDate('pagado_at', $fecha)
            ->sum('total');
        $apertura = (float) $datos['apertura'];
        $egresos = (float) ($datos['egresos'] ?? 0);

        $cierre = CierreCaja::create([
            'fecha' => $fecha,
            'turno' => $datos['turno'] ?? 'General',
            'apertura' => $apertura,
            'ingresos' => $ingresos,
            'egresos' => $egresos,
            'saldo_esperado' => $apertura + $ingresosEfectivo - $egresos,
            'saldo_real' => $datos['saldo_real'] ?? null,
            'estado' => 'Cerrada',
        ]);

        return response()->json([
            'mensaje' => 'Cierre de caja registrado.',
            'cierre' => $cierre,
        ], 201);
    }

    public function update(Request $request, string $id)
    {
        $cierre = CierreCaja::findOrFail($id);
        $cierre->update(['estado' => 'Abierta']);

        return response()->json([
            'mensaje' => 'Turno reabierto.',
            'cierre' => $cierre->fresh(),
        ]);
    }
}
