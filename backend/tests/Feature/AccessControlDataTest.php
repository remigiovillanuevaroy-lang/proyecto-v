<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\User;
use Database\Seeders\DevelopmentUsersSeeder;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AccessControlDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_default_roles_have_module_and_special_permissions(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);

        $this->assertDatabaseCount('roles', 6);
        $mozo = Role::where('name', 'Mozo')->firstOrFail();

        $this->assertTrue($mozo->allows('pos_pedidos', 'create'));
        $this->assertTrue($mozo->allows('pos_pedidos', 'edit'));
        $this->assertFalse($mozo->allows('pos_pedidos', 'delete'));
        $this->assertTrue($mozo->modulePermissions()->where('module', 'pos_pedidos')->value('own_only'));
        $this->assertTrue($mozo->hasSpecialPermission('comanda.entregar'));
        $this->assertFalse($mozo->hasSpecialPermission('caja.cobrar'));
    }

    public function test_development_accounts_are_created_with_hashed_temporary_passwords_and_roles(): void
    {
        $this->seed(DevelopmentUsersSeeder::class);

        $this->assertDatabaseCount('users', 6);
        $luis = User::where('email', 'luis.chef@mpp.pe')->firstOrFail();

        $this->assertTrue(Hash::check(DevelopmentUsersSeeder::TEMPORARY_PASSWORD, $luis->password));
        $this->assertTrue($luis->must_change_password);
        $this->assertTrue($luis->active);
        $this->assertTrue($luis->hasRole('Cocina'));
    }
}
