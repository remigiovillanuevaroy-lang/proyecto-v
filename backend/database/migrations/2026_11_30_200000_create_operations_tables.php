<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('personal', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120);
            $table->string('cargo', 80);
            $table->string('turno', 120);
            $table->string('telefono', 25)->nullable();
            $table->string('estado', 30)->default('Activo');
            $table->timestamps();
        });

        Schema::create('comandas', function (Blueprint $table) {
            $table->id();
            $table->string('numero', 30)->unique();
            $table->foreignId('mesa_id')->nullable()->constrained('mesas')->nullOnDelete();
            $table->foreignId('personal_id')->nullable()->constrained('personal')->nullOnDelete();
            $table->string('cliente', 120)->nullable();
            $table->string('canal', 30)->default('Salón');
            $table->string('estado', 20)->default('Abierta');
            $table->decimal('subtotal', 10, 2)->default(0);
            $table->decimal('igv', 10, 2)->default(0);
            $table->decimal('total', 10, 2)->default(0);
            $table->string('metodo_pago', 40)->nullable();
            $table->string('tipo_comprobante', 20)->nullable();
            $table->string('numero_comprobante', 30)->nullable();
            $table->timestamp('pagado_at')->nullable();
            $table->timestamps();

            $table->index(['estado', 'created_at']);
        });

        Schema::create('comanda_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('comanda_id')->constrained('comandas')->cascadeOnDelete();
            $table->foreignId('plato_id')->nullable()->constrained('platos')->nullOnDelete();
            $table->string('nombre', 120);
            $table->unsignedInteger('cantidad');
            $table->decimal('precio_unitario', 10, 2);
            $table->decimal('subtotal', 10, 2);
            $table->timestamps();
        });

        Schema::create('insumos', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120)->unique();
            $table->decimal('cantidad', 10, 2)->default(0);
            $table->string('unidad', 30);
            $table->decimal('minimo', 10, 2)->default(0);
            $table->decimal('costo_unitario', 10, 2)->default(0);
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });

        Schema::create('movimientos_inventario', function (Blueprint $table) {
            $table->id();
            $table->foreignId('insumo_id')->constrained('insumos')->restrictOnDelete();
            $table->string('tipo', 20);
            $table->decimal('cantidad', 10, 2);
            $table->string('nota', 200)->nullable();
            $table->timestamps();

            $table->index(['insumo_id', 'created_at']);
        });

        Schema::create('cierres_caja', function (Blueprint $table) {
            $table->id();
            $table->date('fecha');
            $table->string('turno', 40)->default('General');
            $table->decimal('apertura', 10, 2)->default(0);
            $table->decimal('ingresos', 10, 2)->default(0);
            $table->decimal('egresos', 10, 2)->default(0);
            $table->decimal('saldo_esperado', 10, 2)->default(0);
            $table->decimal('saldo_real', 10, 2)->nullable();
            $table->string('estado', 20)->default('Cerrada');
            $table->timestamps();

            $table->index(['fecha', 'estado']);
        });

        Schema::create('reclamaciones', function (Blueprint $table) {
            $table->id();
            $table->string('codigo', 30)->unique();
            $table->string('tipo', 20);
            $table->date('fecha_suceso');
            $table->string('nombre', 120);
            $table->string('codigo_cliente', 20)->nullable();
            $table->string('tipo_doc', 20);
            $table->string('dni', 20);
            $table->string('telefono', 25)->nullable();
            $table->string('correo', 150);
            $table->string('sede', 60);
            $table->string('mesa_comanda', 30)->nullable();
            $table->decimal('monto', 10, 2)->nullable();
            $table->string('asunto', 100);
            $table->text('detalle');
            $table->string('peticion', 250)->nullable();
            $table->string('estado', 20)->default('Pendiente');
            $table->boolean('archivada')->default(false);
            $table->timestamps();

            $table->index(['archivada', 'estado', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reclamaciones');
        Schema::dropIfExists('cierres_caja');
        Schema::dropIfExists('movimientos_inventario');
        Schema::dropIfExists('insumos');
        Schema::dropIfExists('comanda_items');
        Schema::dropIfExists('comandas');
        Schema::dropIfExists('personal');
    }
};
