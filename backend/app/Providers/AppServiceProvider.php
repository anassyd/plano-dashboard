<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Return resources as plain JSON (no "data" wrapper), the shape the Next.js app expects.
        JsonResource::withoutWrapping();

        // Admins can do everything; policies in app/Policies decide for everyone else.
        Gate::before(fn (User $user) => $user->is_admin ? true : null);

        // Admin-only actions that don't belong to a model.
        Gate::define('reset-demo', fn (User $user) => false);
        Gate::define('manage-admins', fn (User $user) => false);
    }
}
