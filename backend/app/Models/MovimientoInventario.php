<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MovimientoInventario extends Model
{
    protected $table = 'movimientos_inventario';

    protected $fillable = ['insumo_id', 'tipo', 'cantidad', 'nota'];

    protected $casts = ['cantidad' => 'decimal:2'];

    public function insumo(): BelongsTo
    {
        return $this->belongsTo(Insumo::class);
    }
}
