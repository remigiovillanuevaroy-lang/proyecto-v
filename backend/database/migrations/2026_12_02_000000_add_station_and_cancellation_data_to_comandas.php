<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('comandas', function (Blueprint $table) {
            $table->foreignId('created_by')->nullable()->after('personal_id')
                ->constrained('users')->nullOnDelete();
            $table->timestamp('comprobante_anulado_at')->nullable();
            $table->foreignId('comprobante_anulado_por')->nullable()
                ->constrained('users')->nullOnDelete();
            $table->foreignId('comprobante_autorizado_por')->nullable()
                ->constrained('users')->nullOnDelete();
            $table->text('comprobante_anulacion_motivo')->nullable();
        });

        Schema::table('comanda_items', function (Blueprint $table) {
            $table->string('categoria', 30)->nullable()->after('plato_id');
            $table->string('estado', 30)->default('Pendiente')->after('subtotal');
            $table->foreignId('preparado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('preparado_at')->nullable();
            $table->foreignId('entregado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('entregado_at')->nullable();
            $table->timestamp('anulado_at')->nullable();
            $table->foreignId('anulado_por')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('anulado_autorizado_por')->nullable()
                ->constrained('users')->nullOnDelete();
            $table->text('motivo_anulacion')->nullable();
        });

        DB::table('comanda_items')
            ->whereNotNull('plato_id')
            ->orderBy('id')
            ->chunkById(100, function ($items) {
                foreach ($items as $item) {
                    $categoria = DB::table('platos')
                        ->where('id', $item->plato_id)
                        ->value('categoria');

                    if ($categoria) {
                        DB::table('comanda_items')
                            ->where('id', $item->id)
                            ->update(['categoria' => $categoria]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('comanda_items', function (Blueprint $table) {
            $table->dropForeign(['preparado_por']);
            $table->dropForeign(['entregado_por']);
            $table->dropForeign(['anulado_por']);
            $table->dropForeign(['anulado_autorizado_por']);
            $table->dropColumn([
                'categoria',
                'estado',
                'preparado_por',
                'preparado_at',
                'entregado_por',
                'entregado_at',
                'anulado_at',
                'anulado_por',
                'anulado_autorizado_por',
                'motivo_anulacion',
            ]);
        });

        Schema::table('comandas', function (Blueprint $table) {
            $table->dropForeign(['created_by']);
            $table->dropForeign(['comprobante_anulado_por']);
            $table->dropForeign(['comprobante_autorizado_por']);
            $table->dropColumn([
                'created_by',
                'comprobante_anulado_at',
                'comprobante_anulado_por',
                'comprobante_autorizado_por',
                'comprobante_anulacion_motivo',
            ]);
        });
    }
};
