<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ComandaItem extends Model
{
    protected $table = 'comanda_items';

    protected $fillable = [
        'comanda_id',
        'plato_id',
        'categoria',
        'nombre',
        'cantidad',
        'precio_unitario',
        'subtotal',
        'estado',
        'preparado_por',
        'preparado_at',
        'entregado_por',
        'entregado_at',
        'anulado_at',
        'anulado_por',
        'anulado_autorizado_por',
        'motivo_anulacion',
    ];

    protected $casts = [
        'cantidad' => 'integer',
        'precio_unitario' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'preparado_at' => 'datetime',
        'entregado_at' => 'datetime',
        'anulado_at' => 'datetime',
    ];

    public function comanda(): BelongsTo
    {
        return $this->belongsTo(Comanda::class);
    }

    public function plato(): BelongsTo
    {
        return $this->belongsTo(Plato::class);
    }
}
