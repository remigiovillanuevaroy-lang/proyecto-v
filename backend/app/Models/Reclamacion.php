<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Reclamacion extends Model
{
    protected $table = 'reclamaciones';

    protected $fillable = [
        'codigo',
        'tipo',
        'fecha_suceso',
        'nombre',
        'codigo_cliente',
        'tipo_doc',
        'dni',
        'telefono',
        'correo',
        'sede',
        'mesa_comanda',
        'monto',
        'asunto',
        'detalle',
        'peticion',
        'estado',
        'archivada',
    ];

    protected $casts = [
        'fecha_suceso' => 'date:Y-m-d',
        'monto' => 'decimal:2',
        'archivada' => 'boolean',
    ];
}
