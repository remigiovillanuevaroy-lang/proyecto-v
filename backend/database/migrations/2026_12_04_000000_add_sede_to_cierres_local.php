<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cierres_local', function (Blueprint $table) {
            $table->string('sede', 60)->nullable()->after('fecha');
        });
    }

    public function down(): void
    {
        Schema::table('cierres_local', function (Blueprint $table) {
            $table->dropColumn('sede');
        });
    }
};
