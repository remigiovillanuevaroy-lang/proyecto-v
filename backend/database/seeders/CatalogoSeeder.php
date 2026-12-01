<?php

namespace Database\Seeders;

use App\Models\CategoriaPlato;
use App\Models\Plato;
use Illuminate\Database\Seeder;

class CatalogoSeeder extends Seeder
{
    public function run(): void
    {
        $categorias = [
            'platos' => CategoriaPlato::firstOrCreate(
                ['nombre' => 'Platos Criollos / Marinos'],
                ['descripcion' => 'Platos principales de la carta.', 'orden' => 1, 'activo' => true]
            ),
            'bebidas' => CategoriaPlato::firstOrCreate(
                ['nombre' => 'Bebidas'],
                ['descripcion' => 'Bebidas de la carta.', 'orden' => 2, 'activo' => true]
            ),
        ];

        $productos = [
            [
                'nombre' => 'Ceviche',
                'categoria' => 'platos',
                'precio' => 40.00,
                'descripcion' => 'Pescado fresco del día, leche de tigre tradicional, choclo desgranado y camote glaseado.',
                'imagen' => 'carta8.jpg',
            ],
            [
                'nombre' => 'Anticucho',
                'categoria' => 'platos',
                'precio' => 35.00,
                'descripcion' => 'Tiernos cortes macerados en ají panca, acompañados de papas doradas y choclo tierno.',
                'imagen' => 'carta0.jpg',
            ],
            [
                'nombre' => 'Ají de Gallina',
                'categoria' => 'platos',
                'precio' => 35.00,
                'descripcion' => 'Lomo fino flambeado al wok con cebolla, tomate, ají amarillo, papas crocantes y arroz.',
                'imagen' => 'carta6.jpg',
            ],
            [
                'nombre' => 'Pachamanca',
                'categoria' => 'platos',
                'precio' => 50.00,
                'descripcion' => 'Suave masa de papa amarilla con ají amarillo, rellena de pulpa de cangrejo y palta.',
                'imagen' => 'carta4.jpg',
            ],
            [
                'nombre' => 'Causa',
                'categoria' => 'platos',
                'precio' => 40.00,
                'descripcion' => 'Arroz norteño meloso con mixtura de mariscos selectos, queso parmesano y salsa criolla.',
                'imagen' => 'carta1.jpg',
            ],
            [
                'nombre' => 'Arroz con Pollo',
                'categoria' => 'platos',
                'precio' => 40.00,
                'descripcion' => 'Clásico tacu tacu crocante servido con jugoso asado de tira en reducción de chicha de jora.',
                'imagen' => 'carta11.jpg',
            ],
            [
                'nombre' => 'Chicha Morada',
                'categoria' => 'bebidas',
                'precio' => 20.00,
                'descripcion' => 'Maíz morado hervido con piña, membrillo, canela, clavo y gotas de limón fresco.',
                'imagen' => 'carta2.jpg',
            ],
            [
                'nombre' => 'Inka Cola',
                'categoria' => 'bebidas',
                'precio' => 15.00,
                'descripcion' => 'Pisco Quebranta premium, pulpa de maracuyá fresca, jarabe y amargo de angostura.',
                'imagen' => 'carta3.jpg',
            ],
            [
                'nombre' => 'Chicha de Jora',
                'categoria' => 'bebidas',
                'precio' => 30.00,
                'descripcion' => 'Naranjas recién exprimidas al instante.',
                'imagen' => 'carta5.jpg',
            ],
            [
                'nombre' => 'Pisco Sour',
                'categoria' => 'bebidas',
                'precio' => 30.00,
                'descripcion' => 'Pisco aromático, ginger ale, zumo de limón y gotas de amargo de angostura.',
                'imagen' => 'carta7.jpg',
            ],
            [
                'nombre' => 'Maracuyá',
                'categoria' => 'bebidas',
                'precio' => 25.00,
                'descripcion' => 'Botella 330ml bien helada.',
                'imagen' => 'carta9.jpg',
            ],
            [
                'nombre' => 'Machu Picchu',
                'categoria' => 'bebidas',
                'precio' => 35.00,
                'descripcion' => 'Nuestra receta emblema con pisco Italia seleccionado.',
                'imagen' => 'carta10.jpg',
            ],
        ];

        foreach ($productos as $producto) {
            $categoria = $producto['categoria'];
            unset($producto['categoria']);

            Plato::firstOrCreate(
                ['nombre' => $producto['nombre']],
                array_merge($producto, [
                    'categoria_id' => $categorias[$categoria]->id,
                    'categoria' => $categoria,
                    'tipo' => $categoria === 'platos' ? 'comedor' : 'bebida',
                    'disponible' => true,
                    'activo' => true,
                ])
            );
        }
    }
}
