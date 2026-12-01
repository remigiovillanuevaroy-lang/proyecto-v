<?php

namespace Database\Seeders;

use App\Models\Role;
use Illuminate\Database\Seeder;

class RolesAndPermissionsSeeder extends Seeder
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

    public function run(): void
    {
        $roleDefinitions = [
            'Super Administrador' => [
                'description' => 'Dueño. Control total del sistema.',
                'icon' => 'shield',
                'color' => '#d4af37',
                'home_screen' => 'dashboard',
                'is_system' => true,
            ],
            'Administrador' => [
                'description' => 'Encargado o gerente del local.',
                'icon' => 'briefcase',
                'color' => '#c49b32',
                'home_screen' => 'dashboard',
                'is_system' => false,
            ],
            'Cajero' => [
                'description' => 'Gestiona la caja y los cobros.',
                'icon' => 'cash-register',
                'color' => '#48bb78',
                'home_screen' => 'caja_facturacion',
                'is_system' => false,
            ],
            'Mozo' => [
                'description' => 'Atiende mesas y registra pedidos.',
                'icon' => 'utensils',
                'color' => '#63b3ed',
                'home_screen' => 'pos_pedidos',
                'is_system' => false,
            ],
            'Cocina' => [
                'description' => 'Prepara platos y gestiona comandas de cocina.',
                'icon' => 'chef-hat',
                'color' => '#ed8936',
                'home_screen' => 'comandas',
                'is_system' => false,
            ],
            'Barra' => [
                'description' => 'Prepara bebidas y gestiona comandas de barra.',
                'icon' => 'glass',
                'color' => '#9f7aea',
                'home_screen' => 'comandas',
                'is_system' => false,
            ],
        ];

        $roleModuleAccess = [
            'Cajero' => [
                'pos_pedidos' => $this->access(true, true, true, true),
                'comandas' => $this->access(true),
                'reservas' => $this->access(true, true),
                'catalogo_menu' => $this->access(true),
                'caja_facturacion' => $this->access(true, true),
            ],
            'Mozo' => [
                'pos_pedidos' => $this->access(true, true, true, false, true),
                'comandas' => $this->access(true, false, false, false, true),
                'reservas' => $this->access(true),
                'catalogo_menu' => $this->access(true),
            ],
            'Cocina' => [
                'comandas' => $this->access(true),
                'catalogo_menu' => $this->access(true),
                'inventario_almacen' => $this->access(true, true),
            ],
            'Barra' => [
                'comandas' => $this->access(true),
                'catalogo_menu' => $this->access(true),
                'inventario_almacen' => $this->access(true),
            ],
        ];

        $roleSpecialAccess = [
            'Cajero' => [
                'caja.cobrar',
                'caja.emitir_comprobante',
                'caja.abrir_cerrar',
                'comprobante.anular',
            ],
            'Mozo' => ['comanda.entregar'],
            'Cocina' => [
                'catalogo.marcar_agotado.platos',
                'comanda.cambiar_estado',
                'inventario.registrar_consumo_cocina',
            ],
            'Barra' => [
                'catalogo.marcar_agotado.bebidas',
                'comanda.cambiar_estado',
                'inventario.ver_stock_bebidas',
            ],
        ];

        foreach ($roleDefinitions as $name => $attributes) {
            $role = Role::firstOrCreate(['name' => $name], $attributes);
            $isAdministrator = in_array($name, ['Super Administrador', 'Administrador'], true);
            $moduleAccess = $isAdministrator
                ? array_fill_keys(self::MODULES, $this->access(true, true, true, true))
                : ($roleModuleAccess[$name] ?? []);

            foreach (self::MODULES as $module) {
                $role->modulePermissions()->firstOrCreate(
                    ['module' => $module],
                    $moduleAccess[$module] ?? $this->access()
                );
            }

            $specialAccess = match ($name) {
                'Super Administrador' => self::SPECIAL_PERMISSIONS,
                'Administrador' => [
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
                    'mesas.gestionar',
                ],
                default => $roleSpecialAccess[$name] ?? [],
            };

            foreach ($specialAccess as $code) {
                $role->specialPermissions()->firstOrCreate(['code' => $code]);
            }
        }
    }

    private function access(
        bool $view = false,
        bool $create = false,
        bool $edit = false,
        bool $delete = false,
        bool $ownOnly = false
    ): array {
        return [
            'can_view' => $view,
            'can_create' => $create,
            'can_edit' => $edit,
            'can_delete' => $delete,
            'own_only' => $ownOnly,
        ];
    }
}
