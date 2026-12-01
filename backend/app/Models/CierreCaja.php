<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CierreCaja extends Model
{
    protected $table = 'cierres_caja';

    protected $fillable = [
        'fecha',
        'turno',
        'apertura',
        'ingresos',
        'egresos',
        'saldo_esperado',
        'saldo_real',
        'estado',
    ];

    protected $casts = [
        'fecha' => 'date:Y-m-d',
        'apertura' => 'decimal:2',
        'ingresos' => 'decimal:2',
        'egresos' => 'decimal:2',
        'saldo_esperado' => 'decimal:2',
        'saldo_real' => 'decimal:2',
    ];
}
