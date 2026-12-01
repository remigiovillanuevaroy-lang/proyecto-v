<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DevelopmentUsersSeeder extends Seeder
{
    public const TEMPORARY_PASSWORD = 'MPP-Prueba-2026!';

    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Las cuentas de prueba solo se pueden crear en desarrollo o pruebas.');
        }

        $this->call(RolesAndPermissionsSeeder::class);

        $accounts = [
            ['Administrador General', 'admin@mpp.pe', 'Super Administrador'],
            ['Carlos Mendoza', 'carlos.mozo@mpp.pe', 'Mozo'],
            ['Ana Ramírez', 'ana.moza@mpp.pe', 'Mozo'],
            ['Roberto Sánchez', 'roberto.caja@mpp.pe', 'Cajero'],
            ['Luis Flores', 'luis.chef@mpp.pe', 'Cocina'],
            ['Valeria Castillo', 'valeria.bar@mpp.pe', 'Barra'],
        ];

        foreach ($accounts as [$name, $email, $roleName]) {
            $user = User::firstOrCreate(
                ['email' => $email],
                [
                    'name' => $name,
                    'password' => self::TEMPORARY_PASSWORD,
                    'active' => true,
                    'must_change_password' => true,
                ]
            );
            $role = Role::where('name', $roleName)->firstOrFail();

            $user->roles()->syncWithoutDetaching([$role->id => ['assigned_by' => null]]);
        }
    }
}
