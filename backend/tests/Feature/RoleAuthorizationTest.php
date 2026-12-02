<?php

namespace Tests\Feature;

use App\Models\CategoriaPlato;
use App\Models\Comanda;
use App\Models\Insumo;
use App\Models\Mesa;
use App\Models\Plato;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class RoleAuthorizationTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_api_requires_authentication_and_module_permissions(): void
    {
        $this->getJson('/api/comandas')->assertUnauthorized();
        $this->get('/api/comandas')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Unauthenticated.');

        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Mozo');

        $this->getJson('/api/reportes')
            ->assertForbidden()
            ->assertJsonPath('message', 'No tienes acceso a esta sección');

        $this->postJson('/api/platos', [])
            ->assertForbidden()
            ->assertJsonPath('message', 'No tienes acceso a esta sección');

        $this->getJson('/api/platos')->assertOk();
    }

    public function test_kitchen_can_only_mark_dishes_unavailable_and_cannot_reactivate_them(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Cocina');
        $category = CategoriaPlato::create(['nombre' => 'Platos']);
        $dish = Plato::create([
            'categoria_id' => $category->id,
            'nombre' => 'Ceviche de prueba',
            'categoria' => 'platos',
            'tipo' => 'comedor',
            'precio' => 35,
            'disponible' => true,
            'activo' => true,
        ]);

        $this->patchJson("/api/platos/{$dish->id}/disponibilidad", ['disponible' => false])
            ->assertOk();
        $this->assertDatabaseHas('platos', ['id' => $dish->id, 'disponible' => false]);

        $this->patchJson("/api/platos/{$dish->id}/disponibilidad", ['disponible' => true])
            ->assertForbidden();
    }

    public function test_bar_cannot_mark_a_dish_unavailable(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Barra');
        $category = CategoriaPlato::create(['nombre' => 'Platos']);
        $dish = Plato::create([
            'categoria_id' => $category->id,
            'nombre' => 'Plato de prueba',
            'categoria' => 'platos',
            'tipo' => 'comedor',
            'precio' => 20,
            'disponible' => true,
            'activo' => true,
        ]);

        $this->patchJson("/api/platos/{$dish->id}/disponibilidad", ['disponible' => false])
            ->assertForbidden();
        $this->assertDatabaseHas('platos', ['id' => $dish->id, 'disponible' => true]);
    }

    public function test_bar_only_sees_beverage_stock(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Barra');
        $kitchenSupply = Insumo::create([
            'nombre' => 'Limón de cocina',
            'categoria' => 'cocina',
            'cantidad' => 3,
            'unidad' => 'kg',
        ]);
        $drinkSupply = Insumo::create([
            'nombre' => 'Jarabe de goma',
            'categoria' => 'bebidas',
            'cantidad' => 2,
            'unidad' => 'botella',
        ]);

        $this->getJson('/api/insumos')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.nombre', 'Jarabe de goma');
        $this->getJson("/api/insumos/{$kitchenSupply->id}/movimientos")->assertForbidden();
        $this->getJson("/api/insumos/{$drinkSupply->id}/movimientos")->assertOk();
    }

    public function test_kitchen_can_only_register_consumption_for_kitchen_stock(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Cocina');
        $kitchenSupply = Insumo::create([
            'nombre' => 'Papa',
            'categoria' => 'cocina',
            'cantidad' => 10,
            'unidad' => 'kg',
        ]);
        $drinkSupply = Insumo::create([
            'nombre' => 'Agua mineral',
            'categoria' => 'bebidas',
            'cantidad' => 10,
            'unidad' => 'botella',
        ]);

        $this->postJson("/api/insumos/{$kitchenSupply->id}/movimientos", [
            'tipo' => 'Entrada',
            'cantidad' => 1,
        ])->assertForbidden();
        $this->postJson("/api/insumos/{$drinkSupply->id}/movimientos", [
            'tipo' => 'Salida',
            'cantidad' => 1,
        ])->assertForbidden();
        $this->postJson("/api/insumos/{$kitchenSupply->id}/movimientos", [
            'tipo' => 'Salida',
            'cantidad' => 1,
        ])->assertCreated();

        $this->assertDatabaseHas('insumos', ['id' => $kitchenSupply->id, 'cantidad' => '9.00']);
    }

    public function test_public_reservation_endpoints_do_not_expose_or_accept_admin_fields(): void
    {
        $fecha = now()->addDay()->toDateString();
        Mesa::create([
            'numero' => 'PUB-01',
            'sede' => 'Miraflores',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);

        $response = $this->postJson('/api/reservas', [
            'nombre' => 'Cliente Público',
            'correo' => 'cliente@example.com',
            'telefono' => '987654321',
            'sede' => 'Miraflores',
            'fecha' => $fecha,
            'hora_reserva' => '19:00',
            'turno' => '19:00',
            'personas' => 2,
            'estado' => 'Confirmada',
            'pago_estado' => 'Pagado',
            'importe' => 500,
            'datos_pago' => ['aprobado' => true],
        ])->assertCreated();

        $this->assertSame('Pendiente', $response->json('reserva.estado'));
        $this->assertSame('Simulado', $response->json('reserva.pago_estado'));
        $this->assertSame('0.00', $response->json('reserva.importe'));
        $this->assertSame('Web', $response->json('reserva.origen'));

        $availability = $this->getJson(
            "/api/reservas/disponibilidad?fecha={$fecha}&sede=Miraflores&personas=2"
        )
            ->assertOk();
        $availableHours = array_column($availability->json('horarios'), 'hora');
        $this->assertNotContains('19:00', $availableHours);
        $this->assertArrayNotHasKey('correo', $availability->json('horarios.0'));

        $this->getJson('/api/cierres-local')->assertUnauthorized();
        $this->getJson('/api/cierres-local/publicos')->assertOk();
    }

    public function test_kitchen_sees_only_dish_items_and_cannot_advance_them_past_ready(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->authenticateAs('Cocina');
        $comanda = Comanda::create([
            'numero' => 'ORD-KITCHEN-1',
            'estado' => 'Abierta',
        ]);
        $dish = $comanda->items()->create([
            'categoria' => 'platos',
            'nombre' => 'Ceviche',
            'cantidad' => 1,
            'precio_unitario' => 30,
            'subtotal' => 30,
        ]);
        $drink = $comanda->items()->create([
            'categoria' => 'bebidas',
            'nombre' => 'Chicha',
            'cantidad' => 1,
            'precio_unitario' => 8,
            'subtotal' => 8,
        ]);

        $this->getJson('/api/comandas')
            ->assertOk()
            ->assertJsonCount(1, '0.items')
            ->assertJsonPath('0.items.0.categoria', 'platos');

        $this->patchJson("/api/comandas/{$comanda->id}/items/{$dish->id}/estado", [
            'estado' => 'En preparación',
        ])->assertOk();
        $this->patchJson("/api/comandas/{$comanda->id}/items/{$dish->id}/estado", [
            'estado' => 'Listo',
        ])->assertOk();
        $this->patchJson("/api/comandas/{$comanda->id}/items/{$dish->id}/estado", [
            'estado' => 'Entregado',
        ])->assertForbidden();
        $this->patchJson("/api/comandas/{$comanda->id}/items/{$drink->id}/estado", [
            'estado' => 'En preparación',
        ])->assertForbidden();

        $this->assertDatabaseHas('comanda_items', [
            'id' => $dish->id,
            'estado' => 'Listo',
        ]);
    }

    public function test_waiter_sees_only_own_orders_and_can_mark_ready_items_delivered(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $waiter = $this->authenticateAs('Mozo');
        $own = Comanda::create([
            'numero' => 'ORD-WAITER-OWN',
            'estado' => 'Abierta',
            'created_by' => $waiter->id,
        ]);
        $ownItem = $own->items()->create([
            'categoria' => 'platos',
            'nombre' => 'Arroz chaufa',
            'cantidad' => 1,
            'precio_unitario' => 20,
            'subtotal' => 20,
            'estado' => 'Listo',
        ]);
        $other = Comanda::create([
            'numero' => 'ORD-WAITER-OTHER',
            'estado' => 'Abierta',
        ]);
        $other->items()->create([
            'categoria' => 'platos',
            'nombre' => 'Tallarines',
            'cantidad' => 1,
            'precio_unitario' => 22,
            'subtotal' => 22,
        ]);

        $this->getJson('/api/comandas')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.numero', 'ORD-WAITER-OWN');

        $this->patchJson("/api/comandas/{$own->id}/items/{$ownItem->id}/estado", [
            'estado' => 'Entregado',
        ])->assertOk();
        $this->patchJson("/api/comandas/{$other->id}/items/{$other->items()->first()->id}/estado", [
            'estado' => 'En preparación',
        ])->assertForbidden();

        $this->assertDatabaseHas('comanda_items', [
            'id' => $ownItem->id,
            'estado' => 'Entregado',
            'entregado_por' => $waiter->id,
        ]);
    }

    public function test_an_item_cancellation_requires_and_audits_manager_approval(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $actor = $this->authenticateAs('Mozo');
        $manager = User::factory()->create(['password' => Hash::make('manager-secret')]);
        $manager->roles()->attach(Role::where('name', 'Administrador')->firstOrFail());
        $comanda = Comanda::create([
            'numero' => 'ORD-CANCEL-1',
            'estado' => 'Abierta',
            'created_by' => $actor->id,
        ]);
        $item = $comanda->items()->create([
            'categoria' => 'platos',
            'nombre' => 'Ceviche',
            'cantidad' => 1,
            'precio_unitario' => 35,
            'subtotal' => 35,
        ]);

        $payload = [
            'motivo' => 'El cliente cambió el pedido.',
            'autorizador_email' => $manager->email,
            'autorizador_password' => 'manager-secret',
        ];
        $this->postJson("/api/comandas/{$comanda->id}/items/{$item->id}/anular", [
            ...$payload,
            'autorizador_password' => 'incorrecta',
        ])->assertUnprocessable();
        $this->assertDatabaseHas('comanda_items', ['id' => $item->id, 'estado' => 'Pendiente']);

        $this->postJson("/api/comandas/{$comanda->id}/items/{$item->id}/anular", $payload)
            ->assertOk()
            ->assertJsonPath('item.estado', 'Anulado');
        $this->assertDatabaseHas('comanda_items', [
            'id' => $item->id,
            'anulado_por' => $actor->id,
            'anulado_autorizado_por' => $manager->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $actor->id,
            'authorized_by' => $manager->id,
            'action' => 'comanda.item_anulado',
        ]);
        $this->assertDatabaseHas('comandas', ['id' => $comanda->id, 'total' => '0.00']);
    }

    public function test_invoice_cancellation_requires_manager_approval_and_removes_sale_from_paid_state(): void
    {
        $this->seed(RolesAndPermissionsSeeder::class);
        $cashier = $this->authenticateAs('Cajero');
        $manager = User::factory()->create(['password' => Hash::make('manager-secret')]);
        $manager->roles()->attach(Role::where('name', 'Super Administrador')->firstOrFail());
        $comanda = Comanda::create([
            'numero' => 'ORD-VOID-1',
            'estado' => 'Pagada',
            'total' => 35,
            'tipo_comprobante' => 'Boleta',
            'numero_comprobante' => 'B001-00000001',
            'pagado_at' => now(),
        ]);

        $this->postJson("/api/comandas/{$comanda->id}/anular-comprobante", [
            'motivo' => 'Se emitió un comprobante duplicado.',
            'autorizador_email' => $manager->email,
            'autorizador_password' => 'manager-secret',
        ])->assertOk()
            ->assertJsonPath('comanda.estado', 'Anulada');

        $this->assertDatabaseHas('comandas', [
            'id' => $comanda->id,
            'estado' => 'Anulada',
            'comprobante_anulado_por' => $cashier->id,
            'comprobante_autorizado_por' => $manager->id,
        ]);
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $cashier->id,
            'authorized_by' => $manager->id,
            'action' => 'comprobante.anulado',
        ]);
    }

    private function authenticateAs(string $roleName): User
    {
        $user = User::factory()->create();
        $role = Role::where('name', $roleName)->firstOrFail();
        $user->roles()->attach($role);

        $this->withToken(
            $user->createToken('test', ["role:{$role->id}"])->plainTextToken
        );

        return $user;
    }
}
