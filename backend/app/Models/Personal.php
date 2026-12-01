<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Personal extends Model
{
    protected $table = 'personal';

    protected $fillable = ['nombre', 'cargo', 'turno', 'telefono', 'estado'];

    public function comandas(): HasMany
    {
        return $this->hasMany(Comanda::class);
    }
}
