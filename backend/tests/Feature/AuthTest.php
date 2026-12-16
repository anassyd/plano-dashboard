<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_register_creates_an_account_and_returns_a_token(): void
    {
        $res = $this->postJson('/api/register', [
            'name' => 'Laila Samir',
            'email' => 'Laila@Example.com',
            'role' => 'Designer',
            'password' => 'secret123',
        ]);

        $res->assertCreated()
            ->assertJsonStructure(['token', 'user' => ['id', 'name', 'email', 'role', 'color']])
            ->assertJsonPath('user.email', 'laila@example.com') // stored lower-case
            ->assertJsonPath('user.role', 'Designer');
        $this->assertDatabaseHas('activities', ['verb' => 'joined']);
    }

    public function test_register_validates_input(): void
    {
        $this->postJson('/api/register', ['name' => 'A', 'email' => 'not-an-email', 'password' => 'short'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    public function test_register_rejects_an_email_that_already_has_an_account(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $this->postJson('/api/register', ['name' => 'Someone', 'email' => 'taken@example.com', 'password' => 'secret123'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_a_member_added_from_the_team_page_can_claim_their_profile(): void
    {
        $member = User::factory()->create(['email' => 'new@example.com', 'password' => null, 'role' => 'QA']);

        $this->postJson('/api/register', ['name' => 'New Person', 'email' => 'new@example.com', 'password' => 'secret123'])
            ->assertCreated()
            ->assertJsonPath('user.id', (string) $member->id)
            ->assertJsonPath('user.role', 'QA'); // keeps the role set on the Team page

        $this->assertSame(1, User::count());
        $this->postJson('/api/login', ['email' => 'new@example.com', 'password' => 'secret123'])->assertOk();
    }

    public function test_login_returns_a_token_that_works(): void
    {
        $user = User::factory()->create(['email' => 'me@example.com']);

        $token = $this->postJson('/api/login', ['email' => 'ME@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('user.id', (string) $user->id)
            ->json('token');

        $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('email', 'me@example.com');
    }

    public function test_login_fails_with_a_wrong_password(): void
    {
        User::factory()->create(['email' => 'me@example.com']);

        $this->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'wrong'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'Wrong email or password.');
    }

    public function test_a_member_without_a_password_cannot_log_in(): void
    {
        User::factory()->create(['email' => 'pending@example.com', 'password' => null]);

        $this->postJson('/api/login', ['email' => 'pending@example.com', 'password' => ''])->assertUnprocessable();
        $this->postJson('/api/login', ['email' => 'pending@example.com', 'password' => 'anything'])->assertUnprocessable();
    }

    public function test_logout_revokes_the_token(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test')->plainTextToken;

        $this->withToken($token)->postJson('/api/logout')->assertNoContent();

        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_protected_routes_need_a_token(): void
    {
        foreach (['/api/me', '/api/members', '/api/projects', '/api/tasks', '/api/activity'] as $url) {
            $this->getJson($url)->assertUnauthorized();
        }
    }

    public function test_me_returns_the_signed_in_member(): void
    {
        Sanctum::actingAs($user = User::factory()->create());

        $this->getJson('/api/me')->assertOk()->assertExactJson([
            'id' => (string) $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'color' => $user->color,
            'isAdmin' => false,
        ]);
    }
}
