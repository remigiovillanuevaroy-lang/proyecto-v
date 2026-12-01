<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModulePermission
{
    public function handle(
        Request $request,
        Closure $next,
        string $module,
        ?string $action = null
    ): Response {
        $action ??= match ($request->method()) {
            'GET', 'HEAD' => 'view',
            'POST' => 'create',
            'PUT', 'PATCH' => 'edit',
            'DELETE' => 'delete',
            default => '',
        };
        $role = $request->attributes->get('activeRole');

        if (! $role || ! $role->allows($module, $action)) {
            return response()->json(['message' => 'No tienes acceso a esta sección'], 403);
        }

        $request->attributes->set(
            'ownOnly',
            $role->modulePermissions()->where('module', $module)->value('own_only') ?? false
        );

        return $next($request);
    }
}
