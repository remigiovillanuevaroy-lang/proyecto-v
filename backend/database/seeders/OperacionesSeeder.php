<?php

namespace Database\Seeders;

use App\Models\Insumo;
use App\Models\Mesa;
use App\Models\Personal;
use Illuminate\Database\Seeder;

class OperacionesSeeder extends Seeder
{
    public function run(): void
    {
        foreach ([
            ['01', 4, 'Salón'],
            ['02', 2, 'Salón'],
            ['03', 6, 'Salón'],
            ['04', 4, 'Salón'],
            ['05', 2, 'Terraza'],
            ['06', 8, 'Terraza'],
            ['07', 4, 'Terraza'],
            ['08', 4, 'Salón'],
        ] as [$numero, $capacidad, $zona]) {
            Mesa::firstOrCreate(
                ['numero' => $numero],
                ['capacidad' => $capacidad, 'zona' => $zona, 'estado' => 'Libre', 'habilitada' => true]
            );
        }

        foreach ([
            ['Carlos Mendoza', 'Mozo Principal', 'Tarde / Noche (18:00 - 00:00)', '987 112 233', 'Activo'],
            ['Ana Ramírez', 'Moza de Salón', 'Tarde / Noche (18:00 - 00:00)', '976 223 344', 'Activo'],
            ['Luis Flores', 'Chef Ejecutivo', 'Completo (11:00 - 21:00)', '998 334 455', 'Activo'],
            ['Valeria Castillo', 'Bartender', 'Noche (19:00 - 01:00)', '981 445 566', 'Activo'],
            ['Roberto Sánchez', 'Cajero / Administrador', 'Día (11:00 - 19:00)', '984 556 677', 'Descanso'],
            ['Elena Vega', 'Ayudante de Cocina', 'Tarde / Noche (17:00 - 23:30)', '971 667 788', 'Activo'],
        ] as [$nombre, $cargo, $turno, $telefono, $estado]) {
            Personal::firstOrCreate(
                ['nombre' => $nombre],
                ['cargo' => $cargo, 'turno' => $turno, 'telefono' => $telefono, 'estado' => $estado]
            );
        }

        foreach ([
            ['Pescado Corvina / Mero', 18.5, 'kg', 10, 32],
            ['Lomo Fino Res', 6.2, 'kg', 10, 44],
            ['Pisco Quebranta 750ml', 24, 'botellas', 12, 38],
            ['Limón Sutil Peruano', 4, 'kg', 8, 6],
            ['Papas Amarillas Tumbay', 45, 'kg', 20, 5],
            ['Cebolla Roja', 22, 'kg', 15, 4],
        ] as [$nombre, $cantidad, $unidad, $minimo, $costo]) {
            Insumo::firstOrCreate(
                ['nombre' => $nombre],
                [
                    'cantidad' => $cantidad,
                    'unidad' => $unidad,
                    'minimo' => $minimo,
                    'costo_unitario' => $costo,
                    'activo' => true,
                ]
            );
        }
    }
}
