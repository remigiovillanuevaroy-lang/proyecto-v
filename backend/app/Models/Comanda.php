<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Comanda extends Model
{
    protected $table = 'comandas';

    protected $fillable = [
        'numero',
        'mesa_id',
        'personal_id',
        'created_by',
        'cliente',
        'canal',
        'estado',
        'subtotal',
        'igv',
        'total',
        'metodo_pago',
        'tipo_comprobante',
        'numero_comprobante',
        'pagado_at',
        'comprobante_anulado_at',
        'comprobante_anulado_por',
        'comprobante_autorizado_por',
        'comprobante_anulacion_motivo',
    ];

    protected $casts = [
        'subtotal' => 'decimal:2',
        'igv' => 'decimal:2',
        'total' => 'decimal:2',
        'pagado_at' => 'datetime',
        'comprobante_anulado_at' => 'datetime',
    ];

    public function mesa(): BelongsTo
    {
        return $this->belongsTo(Mesa::class);
    }

    public function personal(): BelongsTo
    {
        return $this->belongsTo(Personal::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function items(): HasMany
    {
        return $this->hasMany(ComandaItem::class);
    }
}
