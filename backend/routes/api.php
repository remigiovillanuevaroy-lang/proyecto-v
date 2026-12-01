<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\AccessManagementController;
use App\Http\Controllers\Api\CierreCajaController;
use App\Http\Controllers\Api\CierreLocalController;
use App\Http\Controllers\Api\ComandaController;
use App\Http\Controllers\Api\InventarioController;
use App\Http\Controllers\Api\MesaController;
use App\Http\Controllers\Api\PersonalController;
use App\Http\Controllers\Api\PlatoController;
use App\Http\Controllers\Api\ReclamacionController;
use App\Http\Controllers\Api\ReporteController;
use App\Http\Controllers\Api\ReservaController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->name('auth.')->group(function () {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('login');

    Route::middleware(['auth:sanctum', 'active.user'])->group(function () {
        Route::get('/me', [AuthController::class, 'me'])->name('me');
        Route::post('/select-role', [AuthController::class, 'selectRole'])->name('select-role');
        Route::post('/switch-role', [AuthController::class, 'switchRole'])->name('switch-role');
        Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        Route::post('/change-password', [AuthController::class, 'changePassword'])
            ->name('change-password');
    });
});

Route::get('/up', fn () => response()->json(['status' => 'ok']));

Route::get('/platos', [PlatoController::class, 'index']);
Route::get('/platos/{id}', [PlatoController::class, 'show']);
Route::get('/mesas', [MesaController::class, 'index']);
Route::get('/mesas/{id}', [MesaController::class, 'show']);
Route::get('/cierres-local/publicos', [CierreLocalController::class, 'publicIndex']);
Route::get('/reservas/disponibilidad', [ReservaController::class, 'publicAvailability']);
Route::post('/reservas', [ReservaController::class, 'store']);
Route::post('/reclamaciones', [ReclamacionController::class, 'store']);

Route::middleware(['auth:sanctum', 'active.user', 'selected.role'])->group(function () {
    Route::get('/user', fn (Request $request) => $request->user())
        ->middleware('module.permission:dashboard,view');

    Route::get('/access-management', [AccessManagementController::class, 'index'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::post('/access-management/users', [AccessManagementController::class, 'storeUser'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::patch('/access-management/users/{user}', [AccessManagementController::class, 'updateUser'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::patch('/access-management/users/{user}/status', [AccessManagementController::class, 'updateUserStatus'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::put('/access-management/users/{user}/roles', [AccessManagementController::class, 'updateUserRoles'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::post('/access-management/users/{user}/reset-password', [AccessManagementController::class, 'resetPassword'])
        ->middleware('special.permission:usuarios.gestionar');
    Route::post('/access-management/roles', [AccessManagementController::class, 'storeRole'])
        ->middleware('special.permission:roles.gestionar');
    Route::put('/access-management/roles/{role}', [AccessManagementController::class, 'updateRole'])
        ->middleware('special.permission:roles.gestionar');
    Route::delete('/access-management/roles/{role}', [AccessManagementController::class, 'destroyRole'])
        ->middleware('special.permission:roles.gestionar');

    Route::post('/platos', [PlatoController::class, 'store'])
        ->middleware('module.permission:catalogo_menu,create');
    Route::put('/platos/{id}', [PlatoController::class, 'update'])
        ->middleware('module.permission:catalogo_menu,edit');
    Route::patch('/platos/{id}', [PlatoController::class, 'update'])
        ->middleware('module.permission:catalogo_menu,edit');
    Route::delete('/platos/{id}', [PlatoController::class, 'destroy'])
        ->middleware('module.permission:catalogo_menu,delete');
    Route::patch('/platos/{id}/disponibilidad', [PlatoController::class, 'updateAvailability']);

    Route::post('/mesas', [MesaController::class, 'store'])
        ->middleware('special.permission:mesas.gestionar');
    Route::put('/mesas/{id}', [MesaController::class, 'update'])
        ->middleware('special.permission:mesas.gestionar');
    Route::patch('/mesas/{id}', [MesaController::class, 'update'])
        ->middleware('special.permission:mesas.gestionar');
    Route::delete('/mesas/{id}', [MesaController::class, 'destroy'])
        ->middleware('special.permission:mesas.gestionar');

    Route::get('/reservas', [ReservaController::class, 'index'])
        ->middleware('module.permission:reservas,view');
    Route::get('/reservas/{id}', [ReservaController::class, 'show'])
        ->middleware('module.permission:reservas,view');
    Route::get('/cierres-local', [CierreLocalController::class, 'index'])
        ->middleware('module.permission:reservas,view');
    Route::get('/cierres-local/{id}', [CierreLocalController::class, 'show'])
        ->middleware('module.permission:reservas,view');
    Route::put('/reservas/{id}', [ReservaController::class, 'update'])
        ->middleware('module.permission:reservas,edit');
    Route::patch('/reservas/{id}', [ReservaController::class, 'update'])
        ->middleware('module.permission:reservas,edit');
    Route::delete('/reservas/{id}', [ReservaController::class, 'destroy'])
        ->middleware('module.permission:reservas,delete');

    Route::post('/cierres-local', [CierreLocalController::class, 'store'])
        ->middleware('special.permission:mesas.gestionar');
    Route::put('/cierres-local/{id}', [CierreLocalController::class, 'update'])
        ->middleware('special.permission:mesas.gestionar');
    Route::patch('/cierres-local/{id}', [CierreLocalController::class, 'update'])
        ->middleware('special.permission:mesas.gestionar');
    Route::delete('/cierres-local/{id}', [CierreLocalController::class, 'destroy'])
        ->middleware('special.permission:mesas.gestionar');

    Route::get('/comandas', [ComandaController::class, 'index'])
        ->middleware('module.permission:comandas,view');
    Route::post('/comandas', [ComandaController::class, 'store'])
        ->middleware('module.permission:pos_pedidos,create');
    Route::post('/comandas/{id}/items', [ComandaController::class, 'addItem'])
        ->middleware('module.permission:pos_pedidos,edit');
    Route::patch('/comandas/{id}/items/{itemId}/estado', [ComandaController::class, 'updateItemStatus'])
        ->middleware('module.permission:comandas,view');
    Route::post('/comandas/{id}/items/{itemId}/anular', [ComandaController::class, 'anularItem'])
        ->middleware('module.permission:pos_pedidos,edit');
    Route::post('/comandas/{id}/anular-comprobante', [ComandaController::class, 'anularComprobante'])
        ->middleware([
            'module.permission:caja_facturacion,view',
            'special.permission:comprobante.anular',
        ]);
    Route::post('/comandas/{id}/cobrar', [ComandaController::class, 'cobrar'])
        ->middleware([
            'module.permission:caja_facturacion,view',
            'special.permission:caja.cobrar',
            'special.permission:caja.emitir_comprobante',
        ]);

    Route::get('/personal', [PersonalController::class, 'index'])
        ->middleware('module.permission:usuarios_roles,view');
    Route::post('/personal', [PersonalController::class, 'store'])
        ->middleware('module.permission:usuarios_roles,create');
    Route::get('/personal/{id}', [PersonalController::class, 'show'])
        ->middleware('module.permission:usuarios_roles,view');
    Route::put('/personal/{id}', [PersonalController::class, 'update'])
        ->middleware('module.permission:usuarios_roles,edit');
    Route::patch('/personal/{id}', [PersonalController::class, 'update'])
        ->middleware('module.permission:usuarios_roles,edit');
    Route::delete('/personal/{id}', [PersonalController::class, 'destroy'])
        ->middleware('module.permission:usuarios_roles,delete');

    Route::get('/insumos', [InventarioController::class, 'index'])
        ->middleware('module.permission:inventario_almacen,view');
    Route::post('/insumos', [InventarioController::class, 'store'])
        ->middleware('module.permission:inventario_almacen,edit');
    Route::patch('/insumos/{id}', [InventarioController::class, 'update'])
        ->middleware('module.permission:inventario_almacen,edit');
    Route::get('/insumos/{id}/movimientos', [InventarioController::class, 'movimientos'])
        ->middleware('module.permission:inventario_almacen,view');
    Route::post('/insumos/{id}/movimientos', [InventarioController::class, 'registrarMovimiento'])
        ->middleware([
            'module.permission:inventario_almacen,create',
            'special.permission:inventario.registrar_consumo_cocina',
        ]);

    Route::get('/cierres-caja', [CierreCajaController::class, 'index'])
        ->middleware('module.permission:caja_facturacion,view');
    Route::post('/cierres-caja', [CierreCajaController::class, 'store'])
        ->middleware([
            'module.permission:caja_facturacion,create',
            'special.permission:caja.abrir_cerrar',
        ]);
    Route::patch('/cierres-caja/{id}', [CierreCajaController::class, 'update'])
        ->middleware([
            'module.permission:caja_facturacion,edit',
            'special.permission:caja.abrir_cerrar',
        ]);

    Route::get('/reclamaciones', [ReclamacionController::class, 'index'])
        ->middleware('module.permission:libro_reclamaciones,view');
    Route::patch('/reclamaciones/{id}', [ReclamacionController::class, 'update'])
        ->middleware('module.permission:libro_reclamaciones,edit');
    Route::delete('/reclamaciones/{id}', [ReclamacionController::class, 'destroy'])
        ->middleware('module.permission:libro_reclamaciones,delete');

    Route::get('/reportes', [ReporteController::class, 'index'])
        ->middleware('module.permission:reportes_estadisticas,view');
});
