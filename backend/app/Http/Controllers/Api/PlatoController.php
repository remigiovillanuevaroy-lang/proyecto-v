<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Plato;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PlatoController extends Controller
{
    // Listar platos
    public function index(Request $request)
    {
        $consulta = Plato::with('categoriaPlato');

        if ($request->filled('categoria')) {
            $consulta->where('categoria', $request->categoria);
        }

        if ($request->has('disponible')) {
            $consulta->where('disponible', $request->boolean('disponible'));
        }

        return response()->json($consulta->orderBy('id')->get());
    }

    // Mostrar un plato
    public function show(string $id)
    {
        $plato = Plato::with('categoriaPlato')->findOrFail($id);

        return response()->json($plato);
    }

    // Registrar un plato
    public function store(Request $request)
    {
        $datos = $request->validate([
            'categoria_id' => ['required', 'exists:categorias_platos,id'],
            'nombre' => ['required', 'string', 'max:120'],
            'categoria' => ['required', Rule::in(['platos', 'bebidas'])],
            'tipo' => ['required', 'string', 'max:50'],
            'precio' => ['required', 'numeric', 'min:0'],
            'descripcion' => ['nullable', 'string'],
            'imagen' => ['nullable', 'string', 'max:255'],
            'disponible' => ['sometimes', 'boolean'],
            'activo' => ['sometimes', 'boolean'],
        ]);

        $plato = Plato::create($datos);

        return response()->json($plato->load('categoriaPlato'), 201);
    }

    // Actualizar un plato
    public function update(Request $request, string $id)
    {
        $plato = Plato::findOrFail($id);

        $datos = $request->validate([
            'categoria_id' => ['sometimes', 'required', 'exists:categorias_platos,id'],
            'nombre' => ['sometimes', 'required', 'string', 'max:120'],
            'categoria' => ['sometimes', 'required', Rule::in(['platos', 'bebidas'])],
            'tipo' => ['sometimes', 'required', 'string', 'max:50'],
            'precio' => ['sometimes', 'required', 'numeric', 'min:0'],
            'descripcion' => ['nullable', 'string'],
            'imagen' => ['nullable', 'string', 'max:255'],
            'disponible' => ['sometimes', 'boolean'],
            'activo' => ['sometimes', 'boolean'],
        ]);

        $plato->update($datos);

        return response()->json($plato->load('categoriaPlato'));
    }

    public function updateAvailability(Request $request, string $id): JsonResponse
    {
        $plato = Plato::findOrFail($id);
        $datos = $request->validate([
            'disponible' => ['required', 'boolean'],
        ]);
        $role = $request->attributes->get('activeRole');
        $canManageCatalog = $role?->allows('catalogo_menu', 'edit') ?? false;
        $categoryPermission = $plato->categoria === 'bebidas'
            ? 'catalogo.marcar_agotado.bebidas'
            : 'catalogo.marcar_agotado.platos';

        if (! $canManageCatalog && (
            $datos['disponible'] || ! $role?->hasSpecialPermission($categoryPermission)
        )) {
            return response()->json(['message' => 'No tienes autorización para cambiar la disponibilidad de este producto.'], 403);
        }

        $plato->update(['disponible' => $datos['disponible']]);

        return response()->json($plato->load('categoriaPlato'));
    }

    // Eliminar un plato
    public function destroy(string $id)
    {
        $plato = Plato::findOrFail($id);
        $plato->delete();

        return response()->json([
            'mensaje' => 'Plato eliminado correctamente.'
        ]);
    }
}
