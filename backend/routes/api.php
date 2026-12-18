<?php

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\AttachmentController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\MemberController;
use App\Http\Controllers\PasswordResetController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use Illuminate\Support\Facades\Route;

// Public: sign in or create an account. Throttled to slow down password guessing (AppServiceProvider).
Route::middleware('throttle:auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login']);
});

// Public: "forgot password". Few requests, since each one can send an email.
Route::middleware('throttle:password-reset')->group(function () {
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot']);
    Route::post('/reset-password', [PasswordResetController::class, 'reset']);
});

// Everything else needs a signed-in session (the app) or "Authorization: Bearer <token>" (other clients).
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::apiResource('members', MemberController::class)->except('show');
    Route::apiResource('projects', ProjectController::class);

    Route::post('/tasks/bulk', [TaskController::class, 'bulk']);
    Route::post('/tasks/{task}/move', [TaskController::class, 'move']);
    Route::apiResource('tasks', TaskController::class)->except('show');

    Route::get('/tasks/{task}/attachments', [AttachmentController::class, 'index']);
    Route::post('/tasks/{task}/attachments', [AttachmentController::class, 'store']);
    Route::get('/attachments/{attachment}', [AttachmentController::class, 'download']);
    Route::delete('/attachments/{attachment}', [AttachmentController::class, 'destroy']);

    Route::get('/activity', [ActivityController::class, 'index']);
    Route::post('/demo/reset', [ActivityController::class, 'resetDemo']);
});
