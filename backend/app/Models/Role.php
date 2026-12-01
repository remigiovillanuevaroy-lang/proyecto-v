<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Role extends Model
{
    protected $fillable = [
        'name',
        'description',
        'icon',
        'color',
        'home_screen',
        'is_system',
    ];

    protected function casts(): array
    {
        return [
            'is_system' => 'boolean',
        ];
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('assigned_by')->withTimestamps();
    }

    public function modulePermissions(): HasMany
    {
        return $this->hasMany(RoleModulePermission::class);
    }

    public function specialPermissions(): HasMany
    {
        return $this->hasMany(RoleSpecialPermission::class);
    }

    public function allows(string $module, string $action): bool
    {
        $column = match ($action) {
            'view' => 'can_view',
            'create' => 'can_create',
            'edit' => 'can_edit',
            'delete' => 'can_delete',
            default => null,
        };

        if ($column === null) {
            return false;
        }

        return (bool) $this->modulePermissions()
            ->where('module', $module)
            ->value($column);
    }

    public function hasSpecialPermission(string $code): bool
    {
        return $this->specialPermissions()->where('code', $code)->exists();
    }
}
