<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Comanda;
use App\Models\ComandaItem;
use App\Models\Mesa;
use App\Models\Reserva;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ReporteController extends Controller
{
    public function index(Request $request)
    {
        $datos = $request->validate([
            'desde' => 'sometimes|date',
            'hasta' => 'sometimes|date|after_or_equal:desde',
        ]);

        $desde = Carbon::parse($datos['desde'] ?? now()->startOfMonth()->toDateString())->startOfDay();
        $hasta = Carbon::parse($datos['hasta'] ?? now()->toDateString())->endOfDay();
        $hoy = now()->toDateString();
        $ventasHoy = Comanda::where('estado', 'Pagada')
            ->whereDate('pagado_at', $hoy)
            ->get(['total', 'pagado_at']);
        $ventasPeriodo = Comanda::where('estado', 'Pagada')
            ->whereBetween('pagado_at', [$desde, $hasta])
            ->get(['total']);
        $comandasActivas = Comanda::where('estado', 'Abierta')->count();
        $mesasTotal = Mesa::where('habilitada', true)->count();
        $mesasOcupadas = Mesa::where('habilitada', true)->where('estado', 'Ocupada')->count();

        $ventasPorHora = $ventasHoy->groupBy(
            fn ($comanda) => Carbon::parse($comanda->pagado_at)->format('H:00')
        )->map(fn ($comandas, $hora) => [
            'hora' => $hora,
            'ventas' => round((float) $comandas->sum('total'), 2),
        ])->values();

        $topProductos = ComandaItem::query()
            ->join('comandas', 'comanda_items.comanda_id', '=', 'comandas.id')
            ->where('comandas.estado', 'Pagada')
            ->whereBetween('comandas.pagado_at', [$desde, $hasta])
            ->selectRaw('comanda_items.nombre as nombre, SUM(comanda_items.cantidad) as unidades, SUM(comanda_items.subtotal) as total')
            ->groupBy('comanda_items.nombre')
            ->orderByDesc('unidades')
            ->limit(10)
            ->get();

        return response()->json([
            'periodo' => [
                'desde' => $desde->toDateString(),
                'hasta' => $hasta->toDateString(),
                'ventas' => round((float) $ventasPeriodo->sum('total'), 2),
                'ordenes' => $ventasPeriodo->count(),
                'ticket_promedio' => $ventasPeriodo->isEmpty()
                    ? 0
                    : round((float) $ventasPeriodo->avg('total'), 2),
                'producto_destacado' => $topProductos->first()?->nombre,
            ],
            'hoy' => [
                'ventas' => round((float) $ventasHoy->sum('total'), 2),
                'comandas' => $ventasHoy->count(),
                'comandas_activas' => $comandasActivas,
                'mesas_ocupadas' => $mesasOcupadas,
                'mesas_total' => $mesasTotal,
                'ticket_promedio' => $ventasHoy->isEmpty()
                    ? 0
                    : round((float) $ventasHoy->avg('total'), 2),
            ],
            'ventas_por_hora' => $ventasPorHora,
            'top_productos' => $topProductos,
            'reservas_recientes' => Reserva::orderByDesc('created_at')->limit(5)->get(),
        ]);
    }
}
