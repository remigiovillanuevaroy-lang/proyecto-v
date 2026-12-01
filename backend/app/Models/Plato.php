<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Plato extends Model
{
    protected $table = 'platos';

    protected $fillable = [
        'categoria_id',
        'nombre',
        'categoria',
        'tipo',
        'precio',
        'descripcion',
        'imagen',
        'disponible',
        'activo',
    ];

    protected $casts = [
        'categoria_id' => 'integer',
        'precio' => 'decimal:2',
        'disponible' => 'boolean',
        'activo' => 'boolean',
    ];

    public function categoriaPlato(): BelongsTo
    {
        return $this->belongsTo(CategoriaPlato::class, 'categoria_id');
    }
}