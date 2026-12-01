<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use App\Http\Middleware\EnsureActiveUser;
use App\Http\Middleware\EnsureModulePermission;
use App\Http\Middleware\EnsureSelectedRole;
use App\Http\Middleware\EnsureSpecialPermission;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->redirectGuestsTo(fn (Request $request) => (
            $request->is('api/*') ? null : route('login')
        ));
        $middleware->alias([
            'active.user' => EnsureActiveUser::class,
            'selected.role' => EnsureSelectedRole::class,
            'module.permission' => EnsureModulePermission::class,
            'special.permission' => EnsureSpecialPermission::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (AuthenticationException $exception, Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
        });
    })->create();
