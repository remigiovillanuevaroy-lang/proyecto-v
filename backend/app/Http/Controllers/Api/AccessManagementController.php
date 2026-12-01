<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class AccessManagementController extends Controller
{
    private const MODULES = [
        'dashboard',
        'pos_pedidos',
        'comandas',
        'reservas',
        'catalogo_menu',
        'inventario_almacen',
        'caja_facturacion',
        'reportes_estadisticas',
        'libro_reclamaciones',
        'usuarios_roles',
    ];

    private const SPECIAL_PERMISSIONS = [
        'caja.cobrar',
        'caja.emitir_comprobante',
        'caja.abrir_cerrar',
        'comanda.anular_enviado',
        'comprobante.anular',
        'catalogo.marcar_agotado.platos',
        'catalogo.marcar_agotado.bebidas',
        'comanda.cambiar_estado',
        'comanda.entregar',
        'inventario.registrar_consumo_cocina',
        'inventario.ver_stock_bebidas',
        'usuarios.gestionar',
        'usuarios.gestionar_administradores',
        'roles.gestionar',
        'mesas.gestionar',
    ];

    public function index(Request $request): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        $isSuperAdmin = $this->isSuperAdmin($request);
        $rolesQuery = Role::with(['modulePermissions', 'specialPermissions'])
            ->withCount('users')
            ->orderBy('name');
        $usersQuery = User::with('roles')->orderBy('name');

        if (! $isSuperAdmin) {
            $privilegedRoles = ['Super Administrador', 'Administrador'];
            $rolesQuery->whereNotIn('name', $privilegedRoles);
            $usersQuery->whereDoesntHave('roles', fn ($query) => $query->whereIn('name', $privilegedRoles));
        }

        $roles = $rolesQuery->get();
        $users = $usersQuery->get();

        return response()->json([
            'summary' => [
                'active_users' => User::where('active', true)->count(),
                'role_count' => Role::count(),
                'inactive_users' => User::where('active', false)->count(),
            ],
            'modules' => self::MODULES,
            'special_permissions' => self::SPECIAL_PERMISSIONS,
            'can_manage_roles' => $isSuperAdmin,
            'roles' => $roles->map(fn (Role $role) => $this->rolePayload($role)),
            'users' => $users->map(fn (User $user) => $this->userPayload($user)),
        ]);
    }

    public function storeRole(Request $request): JsonResponse
    {
        $this->ensureSuperAdmin($request);
        $datos = $this->validatedRole($request);

        $role = DB::transaction(function () use ($datos, $request) {
            $role = Role::create([
                'name' => trim($datos['name']),
                'description' => $datos['description'] ?? null,
                'icon' => $datos['icon'] ?? null,
                'color' => $datos['color'] ?? null,
                'home_screen' => $datos['home_screen'],
                'is_system' => false,
            ]);
            $this->savePermissions($role, $datos);
            $this->audit($request, 'role.created', ['role_id' => $role->id, 'name' => $role->name]);

            return $role->load(['modulePermissions', 'specialPermissions'])->loadCount('users');
        });

        return response()->json([
            'message' => 'Rol creado correctamente.',
            'role' => $this->rolePayload($role),
        ], 201);
    }

    public function updateRole(Request $request, Role $role): JsonResponse
    {
        $this->ensureSuperAdmin($request);
        if ($role->is_system) {
            throw new HttpException(403, 'El rol Super Administrador no se puede editar.');
        }

        $datos = $this->validatedRole($request, $role);

        DB::transaction(function () use ($role, $datos, $request) {
            $role->update([
                'name' => trim($datos['name']),
                'description' => $datos['description'] ?? null,
                'icon' => $datos['icon'] ?? null,
                'color' => $datos['color'] ?? null,
                'home_screen' => $datos['home_screen'],
            ]);
            $this->savePermissions($role, $datos);
            $this->audit($request, 'role.updated', ['role_id' => $role->id, 'name' => $role->name]);
        });

        return response()->json([
            'message' => 'Rol actualizado correctamente.',
            'role' => $this->rolePayload($role->fresh(['modulePermissions', 'specialPermissions'])->loadCount('users')),
        ]);
    }

    public function destroyRole(Request $request, Role $role): JsonResponse
    {
        $this->ensureSuperAdmin($request);
        if ($role->is_system) {
            throw new HttpException(403, 'El rol Super Administrador no se puede eliminar.');
        }
        if ($role->users()->exists()) {
            throw ValidationException::withMessages([
                'role' => 'No se puede eliminar un rol que tiene usuarios asignados.',
            ]);
        }

        $name = $role->name;
        $role->delete();
        $this->audit($request, 'role.deleted', ['role_id' => $role->id, 'name' => $name]);

        return response()->json(['message' => 'Rol eliminado correctamente.']);
    }

    public function storeUser(Request $request): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        $datos = $request->validate([
            'name' => 'required|string|max:255',
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role_ids' => 'required|array|min:1',
            'role_ids.*' => ['required', 'integer', 'distinct', 'exists:roles,id'],
        ]);
        $roles = Role::whereIn('id', $datos['role_ids'])->get();
        $this->ensureAssignableRoles($request, $roles);
        $temporaryPassword = Str::password(16);

        $user = DB::transaction(function () use ($request, $datos, $roles, $temporaryPassword) {
            $user = User::create([
                'name' => trim($datos['name']),
                'email' => mb_strtolower(trim($datos['email'])),
                'password' => $temporaryPassword,
                'active' => true,
                'must_change_password' => true,
            ]);
            $this->syncRoles($user, $roles, $request->user()->id);
            $this->audit($request, 'user.created', ['user_id' => $user->id, 'email' => $user->email]);

            return $user->load('roles');
        });

        return response()->json([
            'message' => 'Usuario creado. Debe cambiar la contraseña temporal en su primer ingreso.',
            'temporary_password' => $temporaryPassword,
            'user' => $this->userPayload($user),
        ], 201);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        $this->ensureManageableUser($request, $user);
        $datos = $request->validate([
            'name' => 'required|string|max:255',
            'email' => [
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
        ]);

        $user->update([
            'name' => trim($datos['name']),
            'email' => mb_strtolower(trim($datos['email'])),
        ]);
        $this->audit($request, 'user.updated', ['user_id' => $user->id]);

        return response()->json([
            'message' => 'Usuario actualizado correctamente.',
            'user' => $this->userPayload($user->fresh('roles')),
        ]);
    }

    public function updateUserStatus(Request $request, User $user): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        $datos = $request->validate(['active' => 'required|boolean']);

        if ($user->id === $request->user()->id && ! $datos['active']) {
            throw new HttpException(403, 'No puedes quitarte tu propio acceso.');
        }

        $user = DB::transaction(function () use ($request, $user, $datos) {
            $user = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $this->ensureManageableUser($request, $user);

            if (! $datos['active'] && $user->active && $user->hasRole('Super Administrador')) {
                $this->ensureAnotherActiveSuperAdminExists($user);
            }

            $user->update(['active' => $datos['active']]);
            if (! $datos['active']) {
                $user->tokens()->delete();
            }
            $this->audit($request, $datos['active'] ? 'user.reactivated' : 'user.deactivated', [
                'user_id' => $user->id,
            ]);

            return $user->fresh('roles');
        });

        return response()->json([
            'message' => $datos['active'] ? 'Acceso reactivado.' : 'Acceso quitado.',
            'user' => $this->userPayload($user->fresh('roles')),
        ]);
    }

    public function updateUserRoles(Request $request, User $user): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        if ($user->id === $request->user()->id) {
            throw new HttpException(403, 'No puedes cambiar tus propios roles.');
        }

        $datos = $request->validate([
            'role_ids' => 'required|array|min:1',
            'role_ids.*' => ['required', 'integer', 'distinct', 'exists:roles,id'],
        ]);
        $roles = Role::whereIn('id', $datos['role_ids'])->get();
        $this->ensureAssignableRoles($request, $roles);

        $user = DB::transaction(function () use ($request, $user, $roles) {
            $user = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $this->ensureManageableUser($request, $user);

            $removesActiveSuperAdmin = $user->active
                && $user->hasRole('Super Administrador')
                && ! $roles->contains(fn (Role $role) => $role->name === 'Super Administrador');
            if ($removesActiveSuperAdmin) {
                $this->ensureAnotherActiveSuperAdminExists($user);
            }

            $this->syncRoles($user, $roles, $request->user()->id);
            $this->audit($request, 'user.roles_updated', [
                'user_id' => $user->id,
                'role_ids' => $roles->modelKeys(),
            ]);

            return $user->fresh('roles');
        });

        return response()->json([
            'message' => 'Roles actualizados correctamente.',
            'user' => $this->userPayload($user->fresh('roles')),
        ]);
    }

    public function resetPassword(Request $request, User $user): JsonResponse
    {
        $this->ensureUserManagementRole($request);
        $this->ensureManageableUser($request, $user);
        if ($user->id === $request->user()->id) {
            throw new HttpException(403, 'Usa la opción de cambio de contraseña de tu cuenta.');
        }
        $temporaryPassword = Str::password(16);
        $user->forceFill([
            'password' => $temporaryPassword,
            'must_change_password' => true,
        ])->save();
        $user->tokens()->delete();
        $this->audit($request, 'user.password_reset', ['user_id' => $user->id]);

        return response()->json([
            'message' => 'Contraseña restablecida. Debe cambiarla en el próximo ingreso.',
            'temporary_password' => $temporaryPassword,
        ]);
    }

    private function validatedRole(Request $request, ?Role $role = null): array
    {
        $datos = $request->validate([
            'name' => [
                'required',
                'string',
                'max:80',
                Rule::unique('roles', 'name')->ignore($role?->id),
            ],
            'description' => 'nullable|string|max:255',
            'icon' => 'nullable|string|max:60',
            'color' => ['nullable', 'string', 'max:20', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'home_screen' => ['required', 'string', Rule::in(self::MODULES)],
            'permissions' => 'required|array',
            'permissions.*.view' => 'sometimes|boolean',
            'permissions.*.create' => 'sometimes|boolean',
            'permissions.*.edit' => 'sometimes|boolean',
            'permissions.*.delete' => 'sometimes|boolean',
            'permissions.*.own_only' => 'sometimes|boolean',
            'special_permissions' => 'present|array',
            'special_permissions.*' => ['string', 'distinct', Rule::in(self::SPECIAL_PERMISSIONS)],
        ]);

        if (! in_array($datos['home_screen'], self::MODULES, true)) {
            throw ValidationException::withMessages([
                'home_screen' => 'La pantalla de inicio debe ser un módulo visible para el rol.',
            ]);
        }
        if (! (bool) ($datos['permissions'][$datos['home_screen']]['view'] ?? false)) {
            throw ValidationException::withMessages([
                'home_screen' => 'La pantalla de inicio debe ser un módulo visible para el rol.',
            ]);
        }

        return $datos;
    }

    private function savePermissions(Role $role, array $datos): void
    {
        foreach (self::MODULES as $module) {
            $permissions = $datos['permissions'][$module] ?? [];
            $role->modulePermissions()->updateOrCreate(
                ['module' => $module],
                [
                    'can_view' => (bool) ($permissions['view'] ?? false),
                    'can_create' => (bool) ($permissions['create'] ?? false),
                    'can_edit' => (bool) ($permissions['edit'] ?? false),
                    'can_delete' => (bool) ($permissions['delete'] ?? false),
                    'own_only' => (bool) ($permissions['own_only'] ?? false),
                ]
            );
        }

        $role->specialPermissions()->delete();
        foreach ($datos['special_permissions'] as $permission) {
            $role->specialPermissions()->create(['code' => $permission]);
        }
    }

    private function syncRoles(User $user, $roles, int $assignedBy): void
    {
        $pivot = $roles->mapWithKeys(fn (Role $role) => [
            $role->id => ['assigned_by' => $assignedBy],
        ])->all();
        $user->roles()->sync($pivot);
    }

    private function ensureAssignableRoles(Request $request, $roles): void
    {
        if ($roles->count() === 0) {
            throw ValidationException::withMessages(['role_ids' => 'Selecciona al menos un rol.']);
        }

        if (! $this->isSuperAdmin($request)
            && $roles->contains(fn (Role $role) => in_array($role->name, ['Super Administrador', 'Administrador'], true))) {
            throw new HttpException(403, 'Solo el Super Administrador puede asignar puestos administrativos.');
        }
    }

    private function ensureUserManagementRole(Request $request): void
    {
        $roleName = $request->attributes->get('activeRole')?->name;
        if (! in_array($roleName, ['Super Administrador', 'Administrador'], true)) {
            throw new HttpException(403, 'Solo el personal administrador puede gestionar usuarios.');
        }
    }

    private function ensureSuperAdmin(Request $request): void
    {
        if (! $this->isSuperAdmin($request)) {
            throw new HttpException(403, 'Solo el Super Administrador puede gestionar roles.');
        }
    }

    private function ensureManageableUser(Request $request, User $user): void
    {
        if (
            ! $this->isSuperAdmin($request)
            && ($user->hasRole('Super Administrador') || $user->hasRole('Administrador'))
        ) {
            throw new HttpException(403, 'Solo el Super Administrador puede gestionar usuarios administrativos.');
        }
    }

    private function ensureAnotherActiveSuperAdminExists(User $excludedUser): void
    {
        Role::where('name', 'Super Administrador')->lockForUpdate()->first();
        $count = User::where('active', true)
            ->where('id', '!=', $excludedUser->id)
            ->whereHas('roles', fn ($query) => $query->where('name', 'Super Administrador'))
            ->count();

        if ($count === 0) {
            throw ValidationException::withMessages([
                'user' => 'Debe existir al menos un Super Administrador activo.',
            ]);
        }
    }

    private function isSuperAdmin(Request $request): bool
    {
        return $request->attributes->get('activeRole')?->name === 'Super Administrador';
    }

    private function rolePayload(Role $role): array
    {
        return [
            'id' => $role->id,
            'name' => $role->name,
            'description' => $role->description,
            'icon' => $role->icon,
            'color' => $role->color,
            'home_screen' => $role->home_screen,
            'is_system' => $role->is_system,
            'users_count' => $role->users_count ?? $role->users()->count(),
            'permissions' => $role->modulePermissions->keyBy('module')->map(fn ($permission) => [
                'view' => $permission->can_view,
                'create' => $permission->can_create,
                'edit' => $permission->can_edit,
                'delete' => $permission->can_delete,
                'own_only' => $permission->own_only,
            ]),
            'special_permissions' => $role->specialPermissions->pluck('code')->values(),
        ];
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'active' => $user->active,
            'must_change_password' => $user->must_change_password,
            'last_login_at' => $user->last_login_at?->toISOString(),
            'roles' => $user->roles->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
            ])->values(),
        ];
    }

    private function audit(Request $request, string $action, array $details): void
    {
        AuditLog::create([
            'user_id' => $request->user()->id,
            'action' => $action,
            'details' => $details,
        ]);
    }
}
