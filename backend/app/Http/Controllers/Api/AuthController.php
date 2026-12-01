<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    private const INVALID_CREDENTIALS = 'Usuario o contraseña incorrectos';

    public function login(Request $request): JsonResponse
    {
        $emailInput = $request->input('email');
        $password = $request->input('password');
        if (
            ! is_string($emailInput)
            || ! is_string($password)
            || trim($emailInput) === ''
            || $password === ''
            || strlen($emailInput) > 255
            || strlen($password) > 255
        ) {
            return $this->invalidCredentials();
        }

        $email = mb_strtolower(trim($emailInput));
        $limiterKey = 'mpp-login:' . hash('sha256', $email);

        if (RateLimiter::tooManyAttempts($limiterKey, 5)) {
            return $this->invalidCredentials();
        }
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            RateLimiter::hit($limiterKey, 15 * 60);
            return $this->invalidCredentials();
        }

        $user = DB::transaction(function () use ($email, $password) {
            $candidate = User::whereRaw('LOWER(email) = ?', [$email])
                ->lockForUpdate()
                ->first();

            if (! $candidate) {
                return null;
            }

            if ($candidate->locked_until?->isPast()) {
                $candidate->forceFill([
                    'failed_login_attempts' => 0,
                    'locked_until' => null,
                ])->save();
            }

            if (! $candidate->active || $candidate->locked_until?->isFuture()
                || ! Hash::check($password, $candidate->password)) {
                if ($candidate->active && ! $candidate->locked_until?->isFuture()) {
                    $failures = $candidate->failed_login_attempts + 1;
                    $candidate->forceFill([
                        'failed_login_attempts' => $failures,
                        'locked_until' => $failures >= 5 ? now()->addMinutes(15) : null,
                    ])->save();
                }

                return null;
            }

            $candidate->forceFill([
                'failed_login_attempts' => 0,
                'locked_until' => null,
                'last_login_at' => now(),
            ])->save();

            return $candidate;
        });

        if (! $user) {
            RateLimiter::hit($limiterKey, 15 * 60);
            return $this->invalidCredentials();
        }

        RateLimiter::clear($limiterKey);
        $roles = $user->roles()->orderBy('name')->get();

        if ($roles->isEmpty()) {
            return response()->json([
                'message' => 'Tu usuario no tiene un puesto asignado. Solicita ayuda a un administrador.',
            ], 403);
        }

        if ($roles->count() === 1) {
            $role = $roles->first();
            $token = $this->issueToken($user, $role);

            return $this->sessionResponse($user, $role, $token->plainTextToken);
        }

        $token = $user->createToken('mpp-role-selection', ['role-selection']);

        return $this->sessionResponse($user, null, $token->plainTextToken, true);
    }

    public function selectRole(Request $request): JsonResponse
    {
        return $this->activateRole($request, true);
    }

    public function switchRole(Request $request): JsonResponse
    {
        return $this->activateRole($request, false);
    }

    public function me(Request $request): JsonResponse
    {
        $role = $this->selectedRole($request->user());
        $token = $request->user()->currentAccessToken();
        $abilities = $token?->abilities ?? [];
        $requiresRoleSelection = $role === null
            && in_array('role-selection', $abilities, true);

        if ($role === null && ! $requiresRoleSelection && $token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json([
            'user' => $this->userPayload($request->user(), $role),
            'requires_role_selection' => $requiresRoleSelection,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json(['message' => 'Sesión cerrada correctamente.']);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);
        $user = $request->user();

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'La contraseña actual no es correcta.',
            ]);
        }

        $user->forceFill([
            'password' => $validated['password'],
            'must_change_password' => false,
        ])->save();

        return response()->json(['message' => 'La contraseña se actualizó correctamente.']);
    }

    private function activateRole(Request $request, bool $selectionToken): JsonResponse
    {
        $validated = $request->validate([
            'role_id' => ['required', 'integer', 'exists:roles,id'],
        ]);
        $user = $request->user();
        $role = $user->roles()->whereKey($validated['role_id'])->first();

        if (! $role) {
            return response()->json(['message' => 'No tienes asignado ese puesto.'], 403);
        }

        if ($selectionToken) {
            $abilities = $user->currentAccessToken()?->abilities ?? [];
            if (! in_array('role-selection', $abilities, true)) {
                return response()->json(['message' => 'La selección de puesto ya no está disponible.'], 403);
            }
        }

        $token = $this->issueToken($user, $role);

        return $this->sessionResponse($user, $role, $token->plainTextToken);
    }

    private function issueToken(User $user, Role $role): \Laravel\Sanctum\NewAccessToken
    {
        $currentToken = $user->currentAccessToken();
        if ($currentToken instanceof PersonalAccessToken) {
            $currentToken->delete();
        }

        return $user->createToken('mpp-session', ["role:{$role->id}"]);
    }

    private function selectedRole(User $user): ?Role
    {
        $abilities = $user->currentAccessToken()?->abilities ?? [];
        foreach ($abilities as $ability) {
            if (preg_match('/^role:(\d+)$/', $ability, $matches)) {
                return $user->roles()->whereKey((int) $matches[1])->first();
            }
        }

        return null;
    }

    private function sessionResponse(
        User $user,
        ?Role $activeRole,
        string $token,
        bool $requiresRoleSelection = false
    ): JsonResponse {
        return response()->json([
            'token' => $token,
            'user' => $this->userPayload($user, $activeRole),
            'requires_role_selection' => $requiresRoleSelection,
        ]);
    }

    private function userPayload(User $user, ?Role $activeRole): array
    {
        $roles = $user->roles()->orderBy('name')->get()->map(
            fn (Role $role) => $this->rolePayload($role)
        )->values();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'active' => $user->active,
            'must_change_password' => $user->must_change_password,
            'last_login_at' => $user->last_login_at?->toISOString(),
            'roles' => $roles,
            'active_role' => $activeRole ? $this->rolePayload($activeRole, true) : null,
        ];
    }

    private function rolePayload(Role $role, bool $includePermissions = false): array
    {
        $payload = [
            'id' => $role->id,
            'name' => $role->name,
            'description' => $role->description,
            'icon' => $role->icon,
            'color' => $role->color,
            'home_screen' => $role->home_screen,
        ];

        if ($includePermissions) {
            $payload['permissions'] = $role->modulePermissions()
                ->get()
                ->keyBy('module')
                ->map(fn ($permission) => [
                    'view' => $permission->can_view,
                    'create' => $permission->can_create,
                    'edit' => $permission->can_edit,
                    'delete' => $permission->can_delete,
                    'own_only' => $permission->own_only,
                ]);
            $payload['special_permissions'] = $role->specialPermissions()
                ->pluck('code')
                ->values();
        }

        return $payload;
    }

    private function invalidCredentials(): JsonResponse
    {
        return response()->json(['message' => self::INVALID_CREDENTIALS], 401);
    }
}
