<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MemberTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs($this->user = User::factory()->admin()->create());
    }

    public function test_it_lists_members_without_private_fields(): void
    {
        User::factory()->create();

        $res = $this->getJson('/api/members')->assertOk()->assertJsonCount(2);

        $this->assertSame(['id', 'name', 'email', 'role', 'color', 'isAdmin'], array_keys($res->json('0')));
    }

    public function test_adding_a_member_creates_a_user_without_a_password(): void
    {
        $this->postJson('/api/members', ['name' => 'Hana Ali', 'email' => 'HANA@example.com', 'role' => 'Analyst', 'color' => '#7C3AED'])
            ->assertCreated()
            ->assertJsonPath('email', 'hana@example.com');

        $this->assertNull(User::where('email', 'hana@example.com')->value('password'));
        $this->assertDatabaseHas('activities', ['verb' => 'added', 'target' => 'Hana Ali']);
    }

    public function test_emails_are_unique(): void
    {
        User::factory()->create(['email' => 'dup@example.com']);

        $this->postJson('/api/members', ['name' => 'Dup', 'email' => 'dup@example.com', 'role' => 'Dev', 'color' => '#7C3AED'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_updating_your_profile_keeps_your_own_email_valid(): void
    {
        $this->patchJson("/api/members/{$this->user->id}", ['name' => 'New Name', 'email' => $this->user->email])
            ->assertOk()
            ->assertJsonPath('name', 'New Name');
    }

    public function test_removing_a_member_unassigns_their_tasks_and_revokes_tokens(): void
    {
        $member = User::factory()->create();
        $member->createToken('web');
        $project = Project::factory()->create();
        $project->members()->attach([$member->id, $this->user->id]);
        $task = Task::factory()->for($project)->create(['assignee_id' => $member->id]);

        $this->deleteJson("/api/members/{$member->id}")->assertNoContent();

        $this->assertModelMissing($member);
        $this->assertNull($task->fresh()->assignee_id);
        $this->assertSame([$this->user->id], $project->members()->pluck('users.id')->all());
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_you_cannot_remove_yourself(): void
    {
        User::factory()->admin()->create(); // so this isn't also the last admin
        $this->deleteJson("/api/members/{$this->user->id}")->assertUnprocessable();

        $this->assertModelExists($this->user);
    }
}
