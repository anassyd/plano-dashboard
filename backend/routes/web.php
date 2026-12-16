<?php

use Illuminate\Support\Facades\Route;

// This server only serves the JSON API under /api. The app itself is the Next.js project in ../frontend.
Route::get('/', fn () => response()->json([
    'name' => config('app.name').' API',
    'api' => url('/api'),
]));
