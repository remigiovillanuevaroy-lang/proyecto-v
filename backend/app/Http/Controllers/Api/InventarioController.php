<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Insumo;
use App\Models\MovimientoInventario;
use App\Models\Role;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class InventarioController extends Controller
{
    public function index(Request $request)
    {
        $role = $request->attributes->get('activeRole');
        $query = Insumo::where('activo', true);
        $categories = $this->visibleCategories($role);

        if ($categories !== null) {
            $query->whereIn('categoria', $categories);
        }

        return response()->json($query->orderBy('nombre')->get());
    }

    public function store(Request $request)
    {
        $datos = $request->validate([
            'nombre' => 'required|string|max:120|unique:insumos,nombre',
            'categoria' => ['sometimes', Rule::in(['cocina', 'bebidas'])],
            'cantidad' => 'sometimes|numeric|min:0',
            'unidad' => 'required|string|max:30',
            'minimo' => 'sometimes|numeric|min:0',
            'costo_unitario' => 'sometimes|numeric|min:0',
        ]);

        return response()->json(Insumo::create($datos), 201);
    }

    public function update(Request $request, string $id)
    {
        $insumo = Insumo::findOrFail($id);
        $datos = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:120', Rule::unique('insumos', 'nombre')->ignore($insumo->id)],
            'categoria' => ['required', Rule::in(['cocina', 'bebidas'])],
            'cantidad' => 'sometimes|numeric|min:0',
            'unidad' => 'sometimes|required|string|max:30',
            'minimo' => 'sometimes|numeric|min:0',
            'costo_unitario' => 'sometimes|numeric|min:0',
        ]);

        $insumo->update($datos);

        return response()->json($insumo->fresh());
    }

    public function movimientos(Request $request, string $id)
    {
        $insumo = Insumo::findOrFail($id);
        $this->ensureCanView($request, $insumo);

        return response()->json(
            $insumo->movimientos()->orderByDesc('created_at')->get()
        );
    }

    public function registrarMovimiento(Request $request, string $id)
    {
        $datos = $request->validate([
            'tipo' => ['required', Rule::in(['Entrada', 'Salida'])],
            'cantidad' => 'required|numeric|gt:0',
            'nota' => 'nullable|string|max:200',
        ]);

        $role = $request->attributes->get('activeRole');
        $isKitchenStaff = $role
            && $role->hasSpecialPermission('inventario.registrar_consumo_cocina')
            && ! $role->allows('inventario_almacen', 'edit');

        $movimiento = DB::transaction(function () use ($id, $datos, $isKitchenStaff) {
            $insumo = Insumo::whereKey($id)->lockForUpdate()->firstOrFail();
            $cantidad = (float) $datos['cantidad'];

            if (
                $isKitchenStaff
                && ($datos['tipo'] !== 'Salida' || $insumo->categoria !== 'cocina')
            ) {
                throw new HttpException(403, 'Solo puedes registrar consumo de insumos de cocina.');
            }

            if ($datos['tipo'] === 'Salida' && $cantidad > (float) $insumo->cantidad) {
                throw ValidationException::withMessages([
                    'cantidad' => 'La salida no puede superar el stock disponible.',
                ]);
            }

            $insumo->cantidad += $datos['tipo'] === 'Entrada' ? $cantidad : -$cantidad;
            $insumo->save();

            return $insumo->movimientos()->create([
                'tipo' => $datos['tipo'],
                'cantidad' => $cantidad,
                'nota' => $datos['nota'] ?? null,
            ]);
        });

        return response()->json([
            'mensaje' => 'Movimiento de inventario registrado.',
            'movimiento' => $movimiento,
            'insumo' => $movimiento->insumo()->first(),
        ], 201);
    }

    private function visibleCategories(?Role $role): ?array
    {
        if (! $role || $role->allows('inventario_almacen', 'edit')) {
            return null;
        }

        $categories = [];
        if ($role->hasSpecialPermission('inventario.ver_stock_bebidas')) {
            $categories[] = 'bebidas';
        }
        if ($role->hasSpecialPermission('inventario.registrar_consumo_cocina')) {
            $categories[] = 'cocina';
        }

        return $categories ?: null;
    }

    private function ensureCanView(Request $request, Insumo $insumo): void
    {
        $role = $request->attributes->get('activeRole');
        $categories = $this->visibleCategories($role);

        if ($categories !== null && ! in_array($insumo->categoria, $categories, true)) {
            throw new HttpException(403, 'No tienes acceso a este insumo.');
        }
    }
}
