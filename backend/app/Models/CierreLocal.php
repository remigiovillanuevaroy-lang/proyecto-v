<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CierreLocal extends Model
{
    protected $table = 'cierres_local';

    protected $fillable = [
        'fecha',
        'sede',
        'nombre',
        'personas',
        'motivo',
        'desde',
        'hasta',
        'anticipo',
        'cierra_publico',
        'estado',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
        'personas' => 'integer',
        'anticipo' => 'decimal:2',
        'cierra_publico' => 'boolean',
    ];
}
