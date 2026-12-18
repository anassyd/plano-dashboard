<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** "Forgot password": a one-time emailed link that sets a new password and signs out everywhere. */
class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->withoutDefer(); // the email is sent after the response; run it right away in tests
    }

    /** Asks for a link and returns the token from the email. */
    private function requestToken(User $user, string $lang = 'en'): string
    {
        $this->withHeader('Accept-Language', $lang)->postJson('/api/forgot-password', ['email' => strtoupper($user->email)])->assertOk();
        $token = null;
        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $n) use (&$token) {
            $token = $n->token;

            return true;
        });

        return $token;
    }

    public function test_the_email_links_to_the_app_and_the_token_sets_a_new_password(): void
    {
        $user = User::factory()->create(['email' => 'mona@example.com']);
        $token = $this->requestToken($user);

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $n) use ($user) {
            $mail = $n->toMail($user);

            return str_starts_with($mail->actionUrl, 'http://localhost:3000/reset-password?token=')
                && str_contains($mail->actionUrl, 'email=mona%40example.com');
        });

        $this->postJson('/api/reset-password', ['token' => $token, 'email' => 'mona@example.com', 'password' => 'a-new-password'])
            ->assertOk();
        $this->assertTrue(Hash::check('a-new-password', $user->fresh()->password));
        $this->postJson('/api/login', ['email' => 'mona@example.com', 'password' => 'a-new-password'])->assertOk();
    }

    public function test_the_answer_is_the_same_whether_or_not_the_email_has_an_account(): void
    {
        $user = User::factory()->create(['email' => 'real@example.com']);
        $known = $this->postJson('/api/forgot-password', ['email' => 'real@example.com'])->assertOk()->json();
        $unknown = $this->postJson('/api/forgot-password', ['email' => 'nobody@example.com'])->assertOk()->json();

        $this->assertSame($known, $unknown);
        Notification::assertSentTo($user, ResetPassword::class);
        Notification::assertCount(1);
    }

    public function test_a_link_works_only_once(): void
    {
        $user = User::factory()->create();
        $token = $this->requestToken($user);
        $body = ['token' => $token, 'email' => $user->email, 'password' => 'first-new-pass'];

        $this->postJson('/api/reset-password', $body)->assertOk();
        $this->postJson('/api/reset-password', [...$body, 'password' => 'second-new-pass'])
            ->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_a_wrong_or_expired_token_is_refused(): void
    {
        $user = User::factory()->create();
        $token = $this->requestToken($user);

        $this->postJson('/api/reset-password', ['token' => 'not-the-token', 'email' => $user->email, 'password' => 'new-password'])
            ->assertUnprocessable()->assertJsonValidationErrors('token');

        $this->travel(61)->minutes();
        $this->postJson('/api/reset-password', ['token' => $token, 'email' => $user->email, 'password' => 'new-password'])
            ->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_resetting_signs_the_member_out_everywhere(): void
    {
        $user = User::factory()->create();
        $user->createToken('phone');
        DB::table('sessions')->insert(['id' => 'abc', 'user_id' => $user->id, 'payload' => '', 'last_activity' => time()]);
        $token = $this->requestToken($user);

        $this->postJson('/api/reset-password', ['token' => $token, 'email' => $user->email, 'password' => 'new-password'])->assertOk();
        $this->assertSame(0, $user->tokens()->count());
        $this->assertDatabaseMissing('sessions', ['user_id' => $user->id]);
    }

    public function test_the_new_password_needs_eight_characters(): void
    {
        $user = User::factory()->create();
        $token = $this->requestToken($user);
        $this->postJson('/api/reset-password', ['token' => $token, 'email' => $user->email, 'password' => 'short'])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_a_member_added_from_the_team_page_can_set_a_password(): void
    {
        $user = User::factory()->create(['password' => null]);
        $token = $this->requestToken($user);
        $this->postJson('/api/reset-password', ['token' => $token, 'email' => $user->email, 'password' => 'my-own-password'])->assertOk();
        $this->postJson('/api/login', ['email' => $user->email, 'password' => 'my-own-password'])->assertOk();
    }

    public function test_the_email_is_in_the_language_of_the_request(): void
    {
        $user = User::factory()->create();
        $this->requestToken($user, 'ar');

        Notification::assertSentTo($user, ResetPassword::class, function (ResetPassword $n) use ($user) {
            $this->assertSame('ar', $n->locale);
            app()->setLocale('ar');
            $html = (string) $n->toMail($user)->render();
            app()->setLocale('en');
            $this->assertStringContainsString('dir="rtl"', $html);
            $this->assertStringContainsString('إعادة تعيين كلمة المرور', $html);

            return true;
        });
    }

    public function test_asking_for_links_is_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/forgot-password', ['email' => "a{$i}@example.com"])->assertOk();
        }
        $this->postJson('/api/forgot-password', ['email' => 'a6@example.com'])->assertTooManyRequests();
    }
}
