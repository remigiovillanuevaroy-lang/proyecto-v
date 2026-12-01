<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Reserva extends Model
{
    protected $table = 'reservas';

    protected $fillable = [
        'cliente_id',
        'mesa_id',
        'codigo',
        'dni',
        'nombre',
        'correo',
        'telefono',
        'sede',
        'fecha',
        'hora_reserva',
        'turno',
        'personas',
        'duracion',
        'mesa_numero',
        'comentarios',
        'estado',
        'plataforma_pago',
        'datos_pago',
        'importe',
        'garantia',
        'pago_estado',
        'origen',
    ];

    protected $casts = [
        'cliente_id' => 'integer',
        'mesa_id' => 'integer',
        'personas' => 'integer',
        'duracion' => 'integer',
        'importe' => 'decimal:2',
        'garantia' => 'decimal:2',
        'datos_pago' => 'array',
        'fecha' => 'date:Y-m-d',
    ];

    public function mesa(): BelongsTo
    {
        return $this->belongsTo(Mesa::class, 'mesa_id');
    }
}
