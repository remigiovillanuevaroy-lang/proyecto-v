<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categorias_platos', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 100);
            $table->text('descripcion')->nullable();
            $table->integer('orden')->default(0);
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });

        Schema::create('platos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('categoria_id')->constrained('categorias_platos')->restrictOnDelete();
            $table->string('nombre', 120);
            $table->string('categoria', 20);
            $table->string('tipo', 50);
            $table->decimal('precio', 10, 2);
            $table->text('descripcion')->nullable();
            $table->string('imagen', 255)->nullable();
            $table->boolean('disponible')->default(true);
            $table->boolean('activo')->default(true);
            $table->timestamps();
        });

        Schema::create('mesas', function (Blueprint $table) {
            $table->id();
            $table->string('numero', 10)->unique();
            $table->integer('capacidad');
            $table->string('zona', 50);
            $table->string('estado', 30)->default('Libre');
            $table->string('motivo', 200)->nullable();
            $table->boolean('habilitada')->default(true);
            $table->timestamps();
        });

        Schema::create('clientes', function (Blueprint $table) {
            $table->id();
            $table->string('nombre', 120);
            $table->string('dni', 20)->nullable()->unique();
            $table->string('correo', 120)->nullable();
            $table->string('telefono', 25)->nullable();
            $table->timestamps();
        });

        Schema::create('reservas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('cliente_id')->nullable()->constrained('clientes')->nullOnDelete();
            $table->foreignId('mesa_id')->nullable()->constrained('mesas')->nullOnDelete();
            $table->string('codigo', 30)->nullable()->unique();
            $table->string('dni', 20)->nullable();
            $table->string('nombre', 120);
            $table->string('correo', 120)->nullable();
            $table->string('telefono', 25)->nullable();
            $table->string('sede', 60);
            $table->date('fecha');
            $table->time('hora_reserva')->nullable();
            $table->string('turno', 20);
            $table->integer('personas');
            $table->integer('duracion')->default(90);
            $table->string('mesa_numero', 10)->nullable();
            $table->text('comentarios')->nullable();
            $table->string('estado', 30)->default('Pendiente');
            $table->string('plataforma_pago', 40)->nullable();
            $table->json('datos_pago')->nullable();
            $table->decimal('importe', 10, 2)->default(0);
            $table->decimal('garantia', 10, 2)->default(0);
            $table->string('pago_estado', 40)->default('Pendiente');
            $table->string('origen', 20)->default('Web');
            $table->timestamps();
        });

        Schema::create('cierres_local', function (Blueprint $table) {
            $table->id();
            $table->date('fecha');
            $table->string('nombre', 120);
            $table->integer('personas');
            $table->string('motivo', 150);
            $table->time('desde');
            $table->time('hasta');
            $table->decimal('anticipo', 10, 2)->default(0);
            $table->boolean('cierra_publico')->default(false);
            $table->string('estado', 20)->default('Abierto');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cierres_local');
        Schema::dropIfExists('reservas');
        Schema::dropIfExists('clientes');
        Schema::dropIfExists('mesas');
        Schema::dropIfExists('platos');
        Schema::dropIfExists('categorias_platos');
    }
};
