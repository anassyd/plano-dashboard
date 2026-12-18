<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

use function Illuminate\Support\defer;

/**
 * "Forgot password": emails a one-time link (Laravel's password broker: the token is stored hashed and
 * expires after an hour, see config/auth.php). The link opens /reset-password in the Next.js app.
 */
class PasswordResetController extends Controller
{
    /**
     * Always answers the same way and sends the email after the response, so neither the message nor the
     * response time tells anyone which emails have an account.
     */
    public function forgot(Request $request): JsonResponse
    {
        $email = strtolower(trim($request->validate(['email' => ['required', 'email', 'max:255']])['email']));
        $locale = app()->getLocale();
        defer(function () use ($email, $locale) {
            app()->setLocale($locale);
            Password::sendResetLink(['email' => $email]);
        });

        return response()->json(['message' => __('If an account with that email exists, we sent it a link to reset the password.')]);
    }

    public function reset(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'max:100'],
        ]);

        $status = Password::reset(
            ['email' => strtolower(trim($data['email'])), 'token' => $data['token'], 'password' => $data['password']],
            function (User $user, string $password) {
                $user->password = $password;
                $user->setRememberToken(Str::random(60));
                $user->save();
                // Whoever had the old password is signed out everywhere.
                $user->tokens()->delete();
                DB::table('sessions')->where('user_id', $user->id)->delete();
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages(['token' => __('This reset link is invalid or has expired. Ask for a new one.')]);
        }

        return response()->json(['message' => __('Your password has been changed. Sign in with the new one.')]);
    }
}
