<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Personal;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class PersonalController extends Controller
{
    public function index()
    {
        return response()->json(Personal::orderBy('nombre')->get());
    }

    public function store(Request $request)
    {
        $datos = $request->validate([
            'nombre' => 'required|string|max:120',
            'cargo' => 'required|string|max:80',
            'turno' => 'required|string|max:120',
            'telefono' => 'nullable|string|max:25',
            'estado' => ['sometimes', Rule::in(['Activo', 'Descanso', 'Inactivo'])],
        ]);

        return response()->json(Personal::create($datos), 201);
    }

    public function show(string $id)
    {
        return response()->json(Personal::findOrFail($id));
    }

    public function update(Request $request, string $id)
    {
        $personal = Personal::findOrFail($id);
        $datos = $request->validate([
            'nombre' => 'sometimes|required|string|max:120',
            'cargo' => 'sometimes|required|string|max:80',
            'turno' => 'sometimes|required|string|max:120',
            'telefono' => 'sometimes|nullable|string|max:25',
            'estado' => ['sometimes', Rule::in(['Activo', 'Descanso', 'Inactivo'])],
        ]);
        $personal->update($datos);

        return response()->json($personal->fresh());
    }

    public function destroy(string $id)
    {
        Personal::findOrFail($id)->delete();

        return response()->json(['mensaje' => 'Registro de personal eliminado.']);
    }
}
