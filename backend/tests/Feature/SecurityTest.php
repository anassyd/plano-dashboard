<?php

namespace Tests\Feature;

use App\Models\Activity;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    use RefreshDatabase;

    /** Requests the Next.js app makes: same site, so Sanctum treats them as stateful (session cookie). */
    private function fromTheApp(): static
    {
        return $this->withHeader('Referer', 'http://localhost:3000/login');
    }

    public function test_signed_out_api_requests_get_401_even_without_asking_for_json(): void
    {
        // A download link opened in a new tab, for example: no Accept header.
        $this->get('/api/me')->assertUnauthorized()->assertJsonPath('message', 'Unauthenticated.');
        $this->get('/api/attachments/1')->assertUnauthorized();
    }

    /* ---------- browser sign-in uses a session cookie, not a token ---------- */

    public function test_the_app_signs_in_with_a_session_and_gets_no_token(): void
    {
        $user = User::factory()->create(['email' => 'me@example.com']);

        $res = $this->fromTheApp()->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'password']);

        $res->assertOk()->assertJsonPath('user.id', (string) $user->id)->assertJsonMissingPath('token');
        $this->assertAuthenticatedAs($user, 'web');
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_registering_from_the_app_signs_in_with_a_session(): void
    {
        $this->fromTheApp()
            ->postJson('/api/register', ['name' => 'New Person', 'email' => 'new@example.com', 'password' => 'secret123'])
            ->assertCreated()
            ->assertJsonMissingPath('token');

        $this->assertAuthenticated('web');
    }

    public function test_signing_out_of_the_app_ends_the_session(): void
    {
        $user = User::factory()->create(['email' => 'me@example.com']);
        $this->fromTheApp()->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'password'])->assertOk();

        $this->fromTheApp()->postJson('/api/logout')->assertNoContent();

        $this->assertGuest('web');
    }

    public function test_other_clients_still_get_a_bearer_token(): void
    {
        User::factory()->create(['email' => 'me@example.com']);

        $this->postJson('/api/login', ['email' => 'me@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonStructure(['token', 'user']);
    }

    public function test_api_tokens_expire(): void
    {
        $token = User::factory()->create()->createToken('api')->plainTextToken;

        $this->withToken($token)->getJson('/api/me')->assertOk();
        $this->app['auth']->forgetGuards();

        $this->travel(config('sanctum.expiration') + 1)->minutes();
        $this->withToken($token)->getJson('/api/me')->assertUnauthorized();
    }

    public function test_removing_a_member_signs_them_out_of_every_browser(): void
    {
        Sanctum::actingAs($admin = User::factory()->admin()->create());
        $member = User::factory()->create();
        DB::table('sessions')->insert(['id' => 'abc', 'user_id' => $member->id, 'payload' => '', 'last_activity' => time()]);

        $this->deleteJson("/api/members/{$member->id}")->assertNoContent();

        $this->assertDatabaseMissing('sessions', ['id' => 'abc']);
    }

    /* ---------- activity doesn't leak hidden projects ---------- */

    public function test_deleting_a_project_removes_its_activity_and_hides_the_deletion_from_members(): void
    {
        $admin = User::factory()->admin()->create();
        $member = User::factory()->create();
        $secret = Project::factory()->create(['name' => 'Secret launch']);
        Activity::record($admin, 'created', 'Secret task', $secret->id);

        Sanctum::actingAs($admin);
        $this->deleteJson("/api/projects/{$secret->id}")->assertNoContent();
        $this->assertDatabaseMissing('activities', ['target' => 'Secret task']);
        $this->getJson('/api/activity')->assertJsonFragment(['verb' => 'deleted project', 'target' => 'Secret launch']);

        Sanctum::actingAs($member);
        $this->getJson('/api/activity')->assertOk()->assertJsonMissing(['target' => 'Secret launch']);
    }

    /* ---------- production safety ---------- */

    public function test_the_root_url_only_describes_the_api(): void
    {
        $this->get('/')->assertOk()->assertJsonStructure(['name', 'api']);
    }
}
