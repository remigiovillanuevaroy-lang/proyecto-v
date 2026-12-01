<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Insumo extends Model
{
    protected $table = 'insumos';

    protected $fillable = [
        'nombre',
        'categoria',
        'cantidad',
        'unidad',
        'minimo',
        'costo_unitario',
        'activo',
    ];

    protected $casts = [
        'cantidad' => 'decimal:2',
        'minimo' => 'decimal:2',
        'costo_unitario' => 'decimal:2',
        'activo' => 'boolean',
    ];

    public function movimientos(): HasMany
    {
        return $this->hasMany(MovimientoInventario::class);
    }
}
