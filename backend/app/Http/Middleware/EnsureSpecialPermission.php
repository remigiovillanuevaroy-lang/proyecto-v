<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSpecialPermission
{
    public function handle(Request $request, Closure $next, string $permission): Response
    {
        $role = $request->attributes->get('activeRole');

        if (! $role || ! $role->hasSpecialPermission($permission)) {
            return response()->json(['message' => 'No tienes autorización para realizar esta acción.'], 403);
        }

        return $next($request);
    }
}
