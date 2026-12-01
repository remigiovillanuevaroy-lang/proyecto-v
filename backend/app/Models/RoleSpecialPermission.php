<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RoleSpecialPermission extends Model
{
    protected $fillable = ['code'];

    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }
}
