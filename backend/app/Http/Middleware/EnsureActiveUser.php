<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user?->active) {
            $token = $user?->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }

            return response()->json(['message' => 'Tu usuario está desactivado.'], 401);
        }

        if ($user->must_change_password
            && ! $request->routeIs('auth.me', 'auth.logout', 'auth.change-password')) {
            return response()->json([
                'message' => 'Debes cambiar tu contraseña antes de continuar.',
                'must_change_password' => true,
            ], 403);
        }

        return $next($request);
    }
}
