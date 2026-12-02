<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Mesa extends Model
{
    protected $table = 'mesas';

    protected $fillable = [
        'numero',
        'sede',
        'capacidad',
        'zona',
        'estado',
        'motivo',
        'habilitada',
    ];

    protected $casts = [
        'capacidad' => 'integer',
        'habilitada' => 'boolean',
    ];

    public function reservas(): HasMany
    {
        return $this->hasMany(Reserva::class, 'mesa_id');
    }

    public function comandas(): HasMany
    {
        return $this->hasMany(Comanda::class, 'mesa_id');
    }
}
