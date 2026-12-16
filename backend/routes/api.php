<?php

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use Illuminate\Support\Facades\Route;

// Public: get a token. Throttled to slow down password guessing.
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Everything else needs "Authorization: Bearer <token>".
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::apiResource('members', MemberController::class)->except('show');
    Route::apiResource('projects', ProjectController::class);

    Route::post('/tasks/bulk', [TaskController::class, 'bulk']);
    Route::post('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::apiResource('tasks', TaskController::class)->except('show');

    Route::get('/activity', [ActivityController::class, 'index']);
    Route::post('/demo/reset', [ActivityController::class, 'resetDemo']);
});
