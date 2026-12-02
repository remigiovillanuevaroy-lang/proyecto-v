<?php

namespace Tests\Feature;

use App\Models\CategoriaPlato;
use App\Models\CierreLocal;
use App\Models\Cliente;
use App\Models\Comanda;
use App\Models\ComandaItem;
use App\Models\Insumo;
use App\Models\Mesa;
use App\Models\Plato;
use App\Models\Reserva;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OperationsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolesAndPermissionsSeeder::class);
        $user = User::factory()->create();
        $role = Role::where('name', 'Super Administrador')->firstOrFail();
        $user->roles()->attach($role);
        $this->withToken($user->createToken('test', ["role:{$role->id}"])->plainTextToken);
    }

    public function test_pos_persists_items_payment_and_releases_the_table(): void
    {
        $mesa = Mesa::create([
            'numero' => '01',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);
        $categoria = CategoriaPlato::create(['nombre' => 'Platos']);
        $plato = Plato::create([
            'categoria_id' => $categoria->id,
            'nombre' => 'Ceviche',
            'categoria' => 'platos',
            'tipo' => 'Entrada',
            'precio' => 35,
            'disponible' => true,
            'activo' => true,
        ]);

        $comandaId = $this->postJson('/api/comandas', ['mesa_id' => $mesa->id])
            ->assertCreated()
            ->json('comanda.id');
        $this->assertDatabaseHas('mesas', ['id' => $mesa->id, 'estado' => 'Ocupada']);
        $this->patchJson("/api/mesas/{$mesa->id}", ['estado' => 'Libre'])->assertUnprocessable();
        $this->deleteJson("/api/mesas/{$mesa->id}")->assertUnprocessable();

        $this->postJson("/api/comandas/{$comandaId}/items", [
            'plato_id' => $plato->id,
            'cantidad' => 1,
        ])->assertOk()->assertJsonPath('comanda.total', '35.00');

        $this->postJson("/api/comandas/{$comandaId}/cobrar", [
            'metodo_pago' => 'Efectivo',
            'tipo_comprobante' => 'Boleta',
        ])->assertOk();

        $this->assertDatabaseHas('comandas', ['id' => $comandaId, 'estado' => 'Pagada']);
        $this->assertDatabaseHas('mesas', ['id' => $mesa->id, 'estado' => 'Libre']);
        $this->assertDatabaseHas('comanda_items', ['comanda_id' => $comandaId, 'plato_id' => $plato->id]);
    }

    public function test_a_reserved_table_requires_a_current_reservation_and_marks_it_seated(): void
    {
        $mesa = Mesa::create([
            'numero' => '02',
            'capacidad' => 2,
            'zona' => 'Salón',
            'estado' => 'Reservada',
            'habilitada' => true,
        ]);
        $reserva = Reserva::create([
            'mesa_id' => $mesa->id,
            'nombre' => 'Cliente Reservado',
            'sede' => 'Miraflores',
            'fecha' => now()->toDateString(),
            'turno' => 'Cena',
            'personas' => 2,
            'estado' => 'Confirmada',
        ]);

        $this->postJson('/api/comandas', ['mesa_id' => $mesa->id])
            ->assertCreated();

        $this->assertDatabaseHas('reservas', ['id' => $reserva->id, 'estado' => 'Sentado']);
        $this->assertDatabaseHas('mesas', ['id' => $mesa->id, 'estado' => 'Ocupada']);
    }

    public function test_inventory_movements_are_persisted_and_cannot_exceed_available_stock(): void
    {
        $insumo = Insumo::create([
            'nombre' => 'Limón',
            'cantidad' => 1,
            'unidad' => 'kg',
            'minimo' => 2,
            'costo_unitario' => 3,
            'activo' => true,
        ]);

        $this->postJson("/api/insumos/{$insumo->id}/movimientos", [
            'tipo' => 'Salida',
            'cantidad' => 2,
        ])->assertUnprocessable();
        $this->assertDatabaseHas('insumos', ['id' => $insumo->id, 'cantidad' => '1.00']);

        $this->postJson("/api/insumos/{$insumo->id}/movimientos", [
            'tipo' => 'Entrada',
            'cantidad' => 1.5,
        ])->assertCreated();
        $this->assertDatabaseHas('insumos', ['id' => $insumo->id, 'cantidad' => '2.50']);
        $this->assertDatabaseHas('movimientos_inventario', ['insumo_id' => $insumo->id, 'tipo' => 'Entrada']);
    }

    public function test_complaint_is_saved_updated_and_archived_via_api(): void
    {
        $payload = [
            'tipo' => 'Reclamo',
            'fecha_suceso' => now()->toDateString(),
            'nombre' => 'Cliente de Prueba',
            'codigo_cliente' => 'CL-20481',
            'tipo_doc' => 'DNI',
            'dni' => '74859612',
            'correo' => 'cliente@example.com',
            'sede' => 'Miraflores',
            'asunto' => 'Demora de pedido',
            'detalle' => 'El pedido demoró más tiempo del informado al momento de realizar la compra.',
        ];

        $id = $this->postJson('/api/reclamaciones', $payload)
            ->assertCreated()
            ->json('reclamacion.id');

        $this->patchJson("/api/reclamaciones/{$id}", ['estado' => 'En Proceso'])
            ->assertOk();
        $this->deleteJson("/api/reclamaciones/{$id}")
            ->assertOk();

        $this->assertDatabaseHas('reclamaciones', [
            'id' => $id,
            'estado' => 'En Proceso',
            'archivada' => true,
        ]);
    }

    public function test_cash_close_counts_only_cash_payments_in_expected_drawer_balance(): void
    {
        Comanda::create([
            'numero' => 'ORD-TEST-1',
            'estado' => 'Pagada',
            'subtotal' => 25.42,
            'igv' => 4.58,
            'total' => 30,
            'metodo_pago' => 'Yape',
            'pagado_at' => now(),
        ]);
        Comanda::create([
            'numero' => 'ORD-TEST-2',
            'estado' => 'Pagada',
            'subtotal' => 16.95,
            'igv' => 3.05,
            'total' => 20,
            'metodo_pago' => 'Efectivo',
            'pagado_at' => now(),
        ]);

        $this->postJson('/api/cierres-caja', [
            'fecha' => now()->toDateString(),
            'apertura' => 100,
            'egresos' => 5,
        ])->assertCreated()
            ->assertJsonPath('cierre.ingresos', '50.00')
            ->assertJsonPath('cierre.saldo_esperado', '115.00');
    }

    public function test_report_totals_and_product_ranking_are_derived_from_paid_orders(): void
    {
        $comanda = Comanda::create([
            'numero' => 'ORD-REPORT-1',
            'estado' => 'Pagada',
            'subtotal' => 29.66,
            'igv' => 5.34,
            'total' => 35,
            'metodo_pago' => 'Efectivo',
            'pagado_at' => now(),
        ]);
        ComandaItem::create([
            'comanda_id' => $comanda->id,
            'nombre' => 'Ceviche',
            'cantidad' => 2,
            'precio_unitario' => 17.50,
            'subtotal' => 35,
        ]);

        $this->getJson('/api/reportes?desde='.now()->toDateString().'&hasta='.now()->toDateString())
            ->assertOk()
            ->assertJsonPath('periodo.ventas', 35)
            ->assertJsonPath('periodo.ordenes', 1)
            ->assertJsonPath('top_productos.0.nombre', 'Ceviche')
            ->assertJsonPath('top_productos.0.unidades', 2);
    }

    public function test_reservation_with_dni_is_linked_to_a_client_record(): void
    {
        $mesa = Mesa::create([
            'numero' => 'RES-01',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);

        $this->postJson('/api/reservas', [
            'dni' => '44556677',
            'nombre' => 'Cliente Reservado',
            'correo' => 'reserva@example.com',
            'telefono' => '987654321',
            'sede' => 'Miraflores',
            'fecha' => now()->addDay()->toDateString(),
            'hora_reserva' => '19:00',
            'turno' => '19:00',
            'personas' => 2,
            'mesa_id' => $mesa->id,
        ])->assertCreated();

        $this->assertDatabaseHas('clientes', [
            'dni' => '44556677',
            'nombre' => 'Cliente Reservado',
        ]);
        $this->assertDatabaseHas('reservas', ['cliente_id' => Cliente::where('dni', '44556677')->value('id')]);
    }

    public function test_public_availability_uses_overlapping_booking_duration_and_separate_locations(): void
    {
        $fecha = now()->addDay()->toDateString();
        $miraflores = Mesa::create([
            'numero' => 'AV-01',
            'sede' => 'Miraflores',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);
        Mesa::create([
            'numero' => 'AV-02',
            'sede' => 'San Isidro',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);
        Reserva::create([
            'mesa_id' => $miraflores->id,
            'mesa_numero' => $miraflores->numero,
            'nombre' => 'Reserva existente',
            'sede' => 'Miraflores',
            'fecha' => $fecha,
            'hora_reserva' => '19:00',
            'turno' => '19:00',
            'personas' => 4,
            'duracion' => 105,
            'estado' => 'Confirmada',
        ]);

        $mirafloresResponse = $this->getJson(
            "/api/reservas/disponibilidad?fecha={$fecha}&sede=Miraflores&personas=4"
        )->assertOk();
        $mirafloresHours = array_column($mirafloresResponse->json('horarios'), 'hora');

        $this->assertNotContains('19:00', $mirafloresHours);
        $this->assertNotContains('20:00', $mirafloresHours);
        $this->assertNotContains('20:30', $mirafloresHours);
        $this->assertContains('22:00', $mirafloresHours);

        $this->getJson(
            "/api/reservas/disponibilidad?fecha={$fecha}&sede=San%20Isidro&personas=4"
        )->assertOk()->assertJsonPath('horarios.0.hora', '13:00');
    }

    public function test_reservation_creation_assigns_a_free_table_and_rejects_overlapping_bookings(): void
    {
        $fecha = now()->addDay()->toDateString();
        $mesa = Mesa::create([
            'numero' => 'BOOK-01',
            'sede' => 'Miraflores',
            'capacidad' => 4,
            'zona' => 'Salón',
            'estado' => 'Libre',
            'habilitada' => true,
        ]);
        $payload = [
            'nombre' => 'Primera reserva',
            'sede' => 'Miraflores',
            'fecha' => $fecha,
            'hora_reserva' => '19:00',
            'turno' => '19:00',
            'personas' => 4,
        ];

        $this->postJson('/api/reservas', $payload)
            ->assertCreated()
            ->assertJsonPath('reserva.mesa_id', $mesa->id);

        $this->postJson('/api/reservas', [
            ...$payload,
            'nombre' => 'Reserva que se cruza',
            'hora_reserva' => '20:00',
            'turno' => '20:00',
        ])->assertUnprocessable();

        $this->postJson('/api/reservas', [
            ...$payload,
            'nombre' => 'Reserva posterior',
            'hora_reserva' => '22:00',
            'turno' => '22:00',
        ])->assertCreated();
    }

    public function test_public_closures_block_only_the_selected_location(): void
    {
        $fecha = now()->addDay()->toDateString();
        foreach (['Miraflores', 'San Isidro'] as $index => $sede) {
            Mesa::create([
                'numero' => 'CLOSE-'.$index,
                'sede' => $sede,
                'capacidad' => 4,
                'zona' => 'Salón',
                'estado' => 'Libre',
                'habilitada' => true,
            ]);
        }

        CierreLocal::create([
            'fecha' => $fecha,
            'sede' => 'Miraflores',
            'nombre' => 'Evento privado',
            'personas' => 10,
            'motivo' => 'Evento',
            'desde' => '12:00',
            'hasta' => '14:00',
            'cierra_publico' => true,
            'estado' => 'Cerrado',
        ]);

        $mirafloresHours = array_column(
            $this->getJson(
                "/api/reservas/disponibilidad?fecha={$fecha}&sede=Miraflores&personas=2"
            )->assertOk()->json('horarios'),
            'hora'
        );
        $sanIsidroHours = array_column(
            $this->getJson(
                "/api/reservas/disponibilidad?fecha={$fecha}&sede=San%20Isidro&personas=2"
            )->assertOk()->json('horarios'),
            'hora'
        );

        $this->assertNotContains('13:00', $mirafloresHours);
        $this->assertContains('13:00', $sanIsidroHours);
    }

    public function test_closure_records_can_be_scoped_per_location(): void
    {
        $payload = [
            'fecha' => now()->addDay()->toDateString(),
            'sede' => 'Miraflores',
            'nombre' => 'Evento privado',
            'personas' => 10,
            'motivo' => 'Evento',
            'desde' => '12:00',
            'hasta' => '14:00',
            'cierra_publico' => true,
            'estado' => 'Cerrado',
        ];

        $this->postJson('/api/cierres-local', $payload)->assertCreated();
        $this->postJson('/api/cierres-local', $payload)->assertUnprocessable();
        $this->postJson('/api/cierres-local', [
            ...$payload,
            'sede' => 'San Isidro',
        ])->assertCreated();
    }
}
