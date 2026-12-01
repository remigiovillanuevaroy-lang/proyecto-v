<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccessManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_administrator_can_manage_only_operational_users_and_cannot_manage_roles(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Administrador');
        $superAdmin = User::factory()->create();
        $superAdmin->roles()->attach(Role::where('name', 'Super Administrador')->firstOrFail());

        $this->getJson('/api/access-management')
            ->assertOk()
            ->assertJsonPath('can_manage_roles', false)
            ->assertJsonMissing(['email' => $superAdmin->email]);

        $this->patchJson("/api/access-management/users/{$superAdmin->id}", [
            'name' => 'Cambio indebido',
            'email' => 'nuevo@example.com',
        ])->assertForbidden();

        $this->postJson('/api/access-management/roles', [])
            ->assertForbidden();
    }

    public function test_user_creation_uses_a_temporary_hashed_password_and_can_be_deactivated(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $admin = $this->authenticateAs('Administrador');
        $waiterRole = Role::where('name', 'Mozo')->firstOrFail();

        $response = $this->postJson('/api/access-management/users', [
            'name' => 'Nuevo Mozo',
            'email' => 'nuevo.mozo@example.com',
            'role_ids' => [$waiterRole->id],
        ])->assertCreated()
            ->assertJsonPath('user.active', true)
            ->assertJsonPath('user.must_change_password', true);

        $user = User::where('email', 'nuevo.mozo@example.com')->firstOrFail();
        $temporaryPassword = $response->json('temporary_password');
        $this->assertNotEmpty($temporaryPassword);
        $this->assertNotSame($temporaryPassword, $user->password);
        $this->assertTrue(Hash::check($temporaryPassword, $user->password));
        $this->assertDatabaseHas('role_user', [
            'user_id' => $user->id,
            'role_id' => $waiterRole->id,
            'assigned_by' => $admin->id,
        ]);

        $this->patchJson("/api/access-management/users/{$user->id}/status", ['active' => false])
            ->assertOk()
            ->assertJsonPath('user.active', false);
        $this->assertDatabaseHas('users', ['id' => $user->id, 'active' => false]);
    }

    public function test_role_creation_starts_with_only_the_explicitly_granted_permissions(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Super Administrador');

        $role = $this->postJson('/api/access-management/roles', [
            'name' => 'Anfitriona',
            'description' => 'Gestiona la recepción de clientes.',
            'icon' => 'user',
            'color' => '#aa8833',
            'home_screen' => 'reservas',
            'permissions' => [
                'reservas' => ['view' => true],
            ],
            'special_permissions' => [],
        ])->assertCreated()
            ->json('role');

        $this->assertSame(true, $role['permissions']['reservas']['view']);
        $this->assertSame(false, $role['permissions']['reservas']['create']);
        $this->assertSame(false, $role['permissions']['dashboard']['view']);
        $this->assertDatabaseHas('role_module_permissions', [
            'role_id' => $role['id'],
            'module' => 'dashboard',
            'can_view' => false,
        ]);
    }

    public function test_last_active_super_admin_cannot_change_own_roles_or_disable_own_access(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $superAdmin = $this->authenticateAs('Super Administrador');

        $this->patchJson("/api/access-management/users/{$superAdmin->id}/status", ['active' => false])
            ->assertForbidden();
        $this->putJson("/api/access-management/users/{$superAdmin->id}/roles", [
            'role_ids' => [Role::where('name', 'Mozo')->value('id')],
        ])->assertForbidden();

        $this->assertDatabaseHas('users', ['id' => $superAdmin->id, 'active' => true]);
        $this->assertDatabaseHas('role_user', [
            'user_id' => $superAdmin->id,
            'role_id' => Role::where('name', 'Super Administrador')->value('id'),
        ]);
    }

    private function authenticateAs(string $roleName): User
    {
        $user = User::factory()->create();
        $role = Role::where('name', $roleName)->firstOrFail();
        $user->roles()->attach($role);
        $this->withToken($user->createToken('test', ["role:{$role->id}"])->plainTextToken);

        return $user;
    }
}
