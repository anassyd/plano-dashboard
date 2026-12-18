<?php

namespace App\Providers;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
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

        // Per IP, with a separate count for each: signing in a lot must not block password resets.
        RateLimiter::for('auth', fn (Request $request) => Limit::perMinute(10)->by('auth|'.$request->ip()));
        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute(5)->by('reset|'.$request->ip()));

        // The reset link in the email opens the Next.js app, which posts the new password to /api/reset-password.
        ResetPassword::createUrlUsing(fn (User $user, string $token) => rtrim(config('app.frontend_url'), '/')
            .'/reset-password?token='.$token.'&email='.urlencode($user->email));
    }
}
