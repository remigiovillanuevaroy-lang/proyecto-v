<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Comanda;
use App\Models\ComandaItem;
use App\Models\Mesa;
use App\Models\Plato;
use App\Models\Reserva;
use App\Events\ReservaActualizada;
use App\Services\ManagerApproval;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ComandaController extends Controller
{
    public function index(Request $request)
    {
        $role = $request->attributes->get('activeRole');
        $stationCategories = [];
        if ($role && $role->hasSpecialPermission('comanda.cambiar_estado') && ! $role->allows('comandas', 'edit')) {
            if ($role->hasSpecialPermission('catalogo.marcar_agotado.platos')) {
                $stationCategories[] = 'platos';
            }
            if ($role->hasSpecialPermission('catalogo.marcar_agotado.bebidas')) {
                $stationCategories[] = 'bebidas';
            }
        }

        $query = Comanda::with(['mesa', 'personal', 'creator', 'items'])
            ->orderByDesc('created_at');

        if ($request->attributes->get('ownOnly')) {
            $query->where('created_by', $request->user()->id);
        }

        if ($stationCategories) {
            $query->whereHas('items', fn ($items) => $items
                ->whereIn('categoria', $stationCategories)
                ->whereNull('anulado_at'));
        }

        $estado = $request->input('estado');
        if ($estado) {
            $query->where('estado', $estado);
        }

        if ($request->filled('fecha')) {
            $query->whereDate(
                $estado === 'Pagada' ? 'pagado_at' : 'created_at',
                $request->input('fecha')
            );
        }

        $comandas = $query->get();

        if ($stationCategories) {
            $comandas->each(fn (Comanda $comanda) => $comanda->setRelation(
                'items',
                $comanda->items->whereIn('categoria', $stationCategories)->values()
            ));
        }

        return response()->json($comandas);
    }

    public function store(Request $request)
    {
        $datos = $request->validate([
            'mesa_id' => 'required|exists:mesas,id',
            'cliente' => 'nullable|string|max:120',
        ]);

        $comanda = DB::transaction(function () use ($datos, $request) {
            $mesa = Mesa::whereKey($datos['mesa_id'])->lockForUpdate()->firstOrFail();

            if (!$mesa->habilitada || !in_array($mesa->estado, ['Libre', 'Reservada'], true)) {
                throw ValidationException::withMessages([
                    'mesa_id' => 'La mesa no está disponible para abrir una comanda.',
                ]);
            }

            if ($mesa->estado === 'Reservada') {
                $reserva = Reserva::where('mesa_id', $mesa->id)
                    ->whereDate('fecha', now()->toDateString())
                    ->whereIn('estado', ['Pendiente', 'Confirmada'])
                    ->lockForUpdate()
                    ->first();

                if (!$reserva) {
                    throw ValidationException::withMessages([
                        'mesa_id' => 'No hay una reserva vigente para ocupar esta mesa.',
                    ]);
                }

                $reserva->update(['estado' => 'Sentado']);
                event(new ReservaActualizada($reserva->fresh('mesa'), 'actualizada'));
            }

            if (Comanda::where('mesa_id', $mesa->id)->where('estado', 'Abierta')->exists()) {
                throw ValidationException::withMessages([
                    'mesa_id' => 'La mesa ya tiene una comanda abierta.',
                ]);
            }

            $comanda = Comanda::create([
                'numero' => 'TMP-' . strtoupper(Str::random(12)),
                'mesa_id' => $mesa->id,
                'created_by' => $request->user()->id,
                'cliente' => $datos['cliente'] ?? null,
                'estado' => 'Abierta',
            ]);
            $comanda->update([
                'numero' => 'ORD-' . now()->format('Ymd') . '-' . str_pad((string) $comanda->id, 6, '0', STR_PAD_LEFT),
            ]);
            $mesa->update(['estado' => 'Ocupada']);

            return $comanda;
        });

        return response()->json([
            'mensaje' => 'Comanda abierta correctamente.',
            'comanda' => $comanda->load(['mesa', 'personal', 'items']),
        ], 201);
    }

    public function addItem(Request $request, string $id)
    {
        $datos = $request->validate([
            'plato_id' => 'required|exists:platos,id',
            'cantidad' => 'required|integer|min:1|max:100',
        ]);

        $comanda = DB::transaction(function () use ($id, $datos, $request) {
            $comanda = Comanda::whereKey($id)->lockForUpdate()->firstOrFail();

            if (
                $request->attributes->get('ownOnly')
                && $comanda->created_by !== $request->user()->id
            ) {
                throw new HttpException(403, 'No tienes acceso a esta comanda.');
            }

            if ($comanda->estado !== 'Abierta') {
                throw ValidationException::withMessages([
                    'comanda' => 'No se pueden agregar productos a una comanda cerrada.',
                ]);
            }

            $plato = Plato::whereKey($datos['plato_id'])
                ->where('activo', true)
                ->where('disponible', true)
                ->first();

            if (!$plato) {
                throw ValidationException::withMessages([
                    'plato_id' => 'El producto no está disponible.',
                ]);
            }

            $item = ComandaItem::where('comanda_id', $comanda->id)
                ->where('plato_id', $plato->id)
                ->where('estado', 'Pendiente')
                ->whereNull('anulado_at')
                ->first();

            if ($item) {
                $item->cantidad += $datos['cantidad'];
            } else {
                $item = new ComandaItem([
                    'plato_id' => $plato->id,
                    'categoria' => $plato->categoria,
                    'nombre' => $plato->nombre,
                    'cantidad' => $datos['cantidad'],
                    'precio_unitario' => $plato->precio,
                    'estado' => 'Pendiente',
                ]);
            }

            $item->categoria = $plato->categoria;
            $item->subtotal = $item->cantidad * $plato->precio;
            $comanda->items()->save($item);

            $total = (float) $comanda->items()->whereNull('anulado_at')->sum('subtotal');
            $subtotal = round($total / 1.18, 2);
            $comanda->update([
                'subtotal' => $subtotal,
                'igv' => round($total - $subtotal, 2),
                'total' => $total,
            ]);

            return $comanda;
        });

        return response()->json([
            'mensaje' => 'Producto agregado a la comanda.',
            'comanda' => $comanda->load(['mesa', 'personal', 'creator', 'items']),
        ]);
    }

    public function cobrar(Request $request, string $id)
    {
        $datos = $request->validate([
            'metodo_pago' => ['required', Rule::in(['Efectivo', 'Tarjeta', 'Yape', 'Plin', 'Transferencia'])],
            'tipo_comprobante' => ['required', Rule::in(['Boleta', 'Factura'])],
        ]);

        $comanda = DB::transaction(function () use ($id, $datos) {
            $comanda = Comanda::with('mesa')->whereKey($id)->lockForUpdate()->firstOrFail();

            if (
                $comanda->estado !== 'Abierta'
                || ! $comanda->items()->whereNull('anulado_at')->exists()
            ) {
                throw ValidationException::withMessages([
                    'comanda' => 'Solo se pueden cobrar comandas abiertas que tengan productos.',
                ]);
            }

            $prefix = $datos['tipo_comprobante'] === 'Factura' ? 'F001' : 'B001';
            $comanda->update([
                'estado' => 'Pagada',
                'metodo_pago' => $datos['metodo_pago'],
                'tipo_comprobante' => $datos['tipo_comprobante'],
                'numero_comprobante' => $prefix . '-' . str_pad((string) $comanda->id, 8, '0', STR_PAD_LEFT),
                'pagado_at' => now(),
            ]);

            if ($comanda->mesa) {
                $reserva = Reserva::where('mesa_id', $comanda->mesa->id)
                    ->whereDate('fecha', now()->toDateString())
                    ->where('estado', 'Sentado')
                    ->lockForUpdate()
                    ->first();

                if ($reserva) {
                    $reserva->update(['estado' => 'Terminada']);
                    event(new ReservaActualizada($reserva->fresh('mesa'), 'actualizada'));
                }

                $tieneReservaFutura = Reserva::where('mesa_id', $comanda->mesa->id)
                    ->whereDate('fecha', '>=', now()->toDateString())
                    ->whereIn('estado', ['Pendiente', 'Confirmada'])
                    ->exists();
                $comanda->mesa->update(['estado' => $tieneReservaFutura ? 'Reservada' : 'Libre']);
            }

            return $comanda;
        });

        return response()->json([
            'mensaje' => 'Comanda cobrada y mesa liberada.',
            'comanda' => $comanda->load(['mesa', 'personal', 'creator', 'items']),
        ]);
    }

    public function updateItemStatus(Request $request, string $id, string $itemId)
    {
        $datos = $request->validate([
            'estado' => ['required', Rule::in(['En preparación', 'Listo', 'Entregado'])],
        ]);
        $role = $request->attributes->get('activeRole');

        $item = DB::transaction(function () use ($request, $datos, $id, $itemId, $role) {
            $comanda = Comanda::whereKey($id)->lockForUpdate()->firstOrFail();
            $item = $comanda->items()->whereKey($itemId)->lockForUpdate()->firstOrFail();

            if ($request->attributes->get('ownOnly') && $comanda->created_by !== $request->user()->id) {
                throw new HttpException(403, 'No tienes acceso a esta comanda.');
            }

            if ($comanda->estado !== 'Abierta' || $item->anulado_at) {
                throw ValidationException::withMessages([
                    'estado' => 'Esta comanda ya no permite cambios de estado.',
                ]);
            }

            $canManage = $role && $role->allows('comandas', 'edit');
            $canPrepare = $role && $role->hasSpecialPermission('comanda.cambiar_estado');
            $canDeliver = $role && $role->hasSpecialPermission('comanda.entregar');
            $nextState = [
                'Pendiente' => 'En preparación',
                'En preparación' => 'Listo',
                'Listo' => 'Entregado',
            ][$item->estado] ?? null;

            if ($datos['estado'] !== $nextState) {
                throw ValidationException::withMessages([
                    'estado' => 'La comanda debe avanzar al siguiente estado.',
                ]);
            }

            if ($datos['estado'] === 'Entregado') {
                if (! $canDeliver && ! $canManage) {
                    throw new HttpException(403, 'No tienes permiso para entregar esta comanda.');
                }
            } elseif (! $canPrepare && ! $canManage) {
                throw new HttpException(403, 'No tienes permiso para cambiar el estado de esta comanda.');
            }

            if ($canPrepare && ! $canManage) {
                $stationCategories = [];
                if ($role->hasSpecialPermission('catalogo.marcar_agotado.platos')) {
                    $stationCategories[] = 'platos';
                }
                if ($role->hasSpecialPermission('catalogo.marcar_agotado.bebidas')) {
                    $stationCategories[] = 'bebidas';
                }
                if (! in_array($item->categoria, $stationCategories, true)) {
                    throw new HttpException(403, 'No tienes permiso para gestionar esta estación.');
                }
            }

            $changes = ['estado' => $datos['estado']];
            if ($datos['estado'] === 'En preparación') {
                $changes['preparado_por'] = $request->user()->id;
                $changes['preparado_at'] = now();
            } elseif ($datos['estado'] === 'Entregado') {
                $changes['entregado_por'] = $request->user()->id;
                $changes['entregado_at'] = now();
            }

            $item->update($changes);

            return $item->fresh();
        });

        return response()->json([
            'mensaje' => 'Estado de la comanda actualizado.',
            'item' => $item,
        ]);
    }

    public function anularItem(Request $request, string $id, string $itemId, ManagerApproval $approval)
    {
        $datos = $request->validate([
            'motivo' => 'required|string|max:500',
            'autorizador_email' => 'required|email',
            'autorizador_password' => 'required|string',
        ]);
        $approver = $approval->authorize($datos['autorizador_email'], $datos['autorizador_password']);

        $item = DB::transaction(function () use ($request, $datos, $id, $itemId, $approver) {
            $comanda = Comanda::whereKey($id)->lockForUpdate()->firstOrFail();
            $item = $comanda->items()->whereKey($itemId)->lockForUpdate()->firstOrFail();

            if ($request->attributes->get('ownOnly') && $comanda->created_by !== $request->user()->id) {
                throw new HttpException(403, 'No tienes acceso a esta comanda.');
            }

            if ($comanda->estado !== 'Abierta' || $item->anulado_at || $item->estado === 'Entregado') {
                throw ValidationException::withMessages([
                    'item' => 'El producto ya no se puede anular.',
                ]);
            }

            $item->update([
                'estado' => 'Anulado',
                'anulado_at' => now(),
                'anulado_por' => $request->user()->id,
                'anulado_autorizado_por' => $approver->id,
                'motivo_anulacion' => $datos['motivo'],
            ]);

            $total = (float) $comanda->items()->whereNull('anulado_at')->sum('subtotal');
            $subtotal = round($total / 1.18, 2);
            $comanda->update([
                'subtotal' => $subtotal,
                'igv' => round($total - $subtotal, 2),
                'total' => $total,
            ]);

            AuditLog::create([
                'user_id' => $request->user()->id,
                'authorized_by' => $approver->id,
                'action' => 'comanda.item_anulado',
                'details' => [
                    'comanda_id' => $comanda->id,
                    'item_id' => $item->id,
                    'producto' => $item->nombre,
                    'motivo' => $datos['motivo'],
                ],
            ]);

            return $item->fresh();
        });

        return response()->json([
            'mensaje' => 'Producto anulado con autorización.',
            'item' => $item,
        ]);
    }

    public function anularComprobante(Request $request, string $id, ManagerApproval $approval)
    {
        $datos = $request->validate([
            'motivo' => 'required|string|max:500',
            'autorizador_email' => 'required|email',
            'autorizador_password' => 'required|string',
        ]);
        $approver = $approval->authorize($datos['autorizador_email'], $datos['autorizador_password']);

        $comanda = DB::transaction(function () use ($request, $datos, $id, $approver) {
            $comanda = Comanda::whereKey($id)->lockForUpdate()->firstOrFail();

            if ($comanda->estado !== 'Pagada' || $comanda->comprobante_anulado_at) {
                throw ValidationException::withMessages([
                    'comprobante' => 'El comprobante no está disponible para anulación.',
                ]);
            }

            $comanda->update([
                'estado' => 'Anulada',
                'comprobante_anulado_at' => now(),
                'comprobante_anulado_por' => $request->user()->id,
                'comprobante_autorizado_por' => $approver->id,
                'comprobante_anulacion_motivo' => $datos['motivo'],
            ]);

            AuditLog::create([
                'user_id' => $request->user()->id,
                'authorized_by' => $approver->id,
                'action' => 'comprobante.anulado',
                'details' => [
                    'comanda_id' => $comanda->id,
                    'numero_comprobante' => $comanda->numero_comprobante,
                    'motivo' => $datos['motivo'],
                ],
            ]);

            return $comanda->fresh(['mesa', 'personal', 'creator', 'items']);
        });

        return response()->json([
            'mensaje' => 'Comprobante anulado con autorización.',
            'comanda' => $comanda,
        ]);
    }
}
