<?php

use App\Http\Middleware\SetLocale;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Requests from the Next.js app (SANCTUM_STATEFUL_DOMAINS) use a session cookie with CSRF protection.
        $middleware->statefulApi();
        // First, so even "Unauthenticated." and throttling errors come back in the client's language.
        $middleware->prependToGroup('api', SetLocale::class);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
        // Framework errors ("This action is unauthorized.", "Too Many Attempts.") and abort() messages
        // are plain English strings: look them up in lang/{locale}.json.
        $exceptions->respond(function (Response $response) {
            if ($response instanceof JsonResponse) {
                $data = $response->getData(true);
                if (is_array($data) && is_string($data['message'] ?? null)) {
                    $data['message'] = __($data['message']);
                    $response->setData($data);
                }
            }

            return $response;
        });
    })->create();
