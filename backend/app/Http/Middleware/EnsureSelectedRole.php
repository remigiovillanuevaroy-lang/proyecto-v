<?php

namespace App\Http\Middleware;

use App\Models\Role;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureSelectedRole
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $abilities = $user?->currentAccessToken()?->abilities ?? [];
        $roleId = null;

        foreach ($abilities as $ability) {
            if (preg_match('/^role:(\d+)$/', $ability, $matches)) {
                $roleId = (int) $matches[1];
                break;
            }
        }

        $role = $roleId
            ? $user->roles()->whereKey($roleId)->first()
            : null;

        if (! $role instanceof Role) {
            $token = $user?->currentAccessToken();
            if ($token instanceof PersonalAccessToken) {
                $token->delete();
            }

            return response()->json(['message' => 'Tu puesto ya no está disponible. Inicia sesión nuevamente.'], 401);
        }

        $request->attributes->set('activeRole', $role);

        return $next($request);
    }
}
