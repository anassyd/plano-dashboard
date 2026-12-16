<?php

namespace App\Http\Controllers;

use App\Http\Resources\MemberResource;
use App\Models\Activity;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    private const COLORS = ['#0F766E', '#2563EB', '#C2410C', '#7C3AED', '#BE185D', '#15803D', '#B45309', '#0369A1'];

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:80'],
            'email' => ['required', 'email', 'max:255'],
            'role' => ['nullable', 'string', 'max:80'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ]);
        $email = strtolower(trim($data['email']));
        $user = User::where('email', $email)->first();

        if ($user?->password) {
            throw ValidationException::withMessages(['email' => __('An account with this email already exists. Sign in instead.')]);
        }

        // A member added from the Team page claims their profile by registering with the same email.
        $user ??= new User(['email' => $email, 'color' => self::COLORS[array_rand(self::COLORS)]]);
        $user->fill([
            'name' => trim($data['name']),
            'role' => trim($data['role'] ?? '') ?: ($user->role ?: 'Team member'),
            'password' => $data['password'],
        ]);
        // The first account on a fresh install runs the workspace.
        if (! User::where('is_admin', true)->exists()) {
            $user->is_admin = true;
        }
        $isNew = ! $user->exists;
        $user->save();
        if ($isNew) {
            Activity::record($user, 'joined', 'the team');
        }

        return $this->signIn($request, $user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);
        $user = User::where('email', strtolower(trim($data['email'])))->first();

        if (! $user?->password || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => __('Wrong email or password.')]);
        }

        return $this->signIn($request, $user);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();
        if ($token instanceof PersonalAccessToken) {
            $token->delete(); // API client
        }
        if ($request->hasSession()) {
            Auth::guard('web')->logout(); // browser
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(null, 204);
    }

    public function me(Request $request): MemberResource
    {
        return new MemberResource($request->user());
    }

    /**
     * The Next.js app (same site, see SANCTUM_STATEFUL_DOMAINS) gets an httpOnly session cookie, which page scripts
     * cannot read. Other API clients (curl, mobile apps) get a bearer token that expires (SANCTUM_EXPIRATION).
     */
    private function signIn(Request $request, User $user, int $status = 200): JsonResponse
    {
        if ($request->hasSession()) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate(); // new session id after login (prevents session fixation)

            return response()->json(['user' => new MemberResource($user)], $status);
        }

        return response()->json([
            'token' => $user->createToken('api')->plainTextToken,
            'user' => new MemberResource($user),
        ], $status);
    }
}
