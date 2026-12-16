<?php

namespace Tests\Feature;

use App\Models\Activity;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * Admins manage everything. Members only see and work in projects they belong to,
 * and can't delete projects, manage the team or restore demo data.
 */
class PermissionTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $member;

    private Project $mine;    // $member belongs to it

    private Project $hidden;  // $member doesn't

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = User::factory()->admin()->create();
        $this->member = User::factory()->create();
        $this->mine = Project::factory()->create(['name' => 'Mine']);
        $this->mine->members()->attach($this->member);
        $this->hidden = Project::factory()->create(['name' => 'Hidden']);
        $this->hidden->members()->attach($this->admin);
    }

    private function actingAsMember(): void
    {
        Sanctum::actingAs($this->member);
    }

    private function taskPayload(Project $project): array
    {
        return ['projectId' => (string) $project->id, 'title' => 'New task', 'status' => 'todo', 'priority' => 'low'];
    }

    /* ---------- registration ---------- */

    public function test_the_first_account_becomes_admin_and_later_ones_do_not(): void
    {
        User::query()->delete();

        $this->postJson('/api/register', ['name' => 'First', 'email' => 'first@example.com', 'password' => 'secret123'])
            ->assertCreated()->assertJsonPath('user.isAdmin', true);
        $this->postJson('/api/register', ['name' => 'Second', 'email' => 'second@example.com', 'password' => 'secret123'])
            ->assertCreated()->assertJsonPath('user.isAdmin', false);
    }

    public function test_registering_cannot_make_you_admin(): void
    {
        $this->postJson('/api/register', ['name' => 'Sneaky', 'email' => 'sneaky@example.com', 'password' => 'secret123', 'isAdmin' => true, 'is_admin' => true])
            ->assertCreated()->assertJsonPath('user.isAdmin', false);
    }

    /* ---------- what members can see ---------- */

    public function test_members_only_see_their_projects(): void
    {
        $this->actingAsMember();

        $this->getJson('/api/projects')->assertOk()->assertJsonCount(1)->assertJsonPath('0.name', 'Mine');
        $this->getJson("/api/projects/{$this->mine->id}")->assertOk();
        $this->getJson("/api/projects/{$this->hidden->id}")->assertNotFound();
    }

    public function test_admins_see_every_project(): void
    {
        Sanctum::actingAs($this->admin);

        $this->getJson('/api/projects')->assertOk()->assertJsonCount(2);
        $this->getJson("/api/projects/{$this->hidden->id}")->assertOk();
    }

    public function test_members_only_see_tasks_in_their_projects(): void
    {
        $visible = Task::factory()->for($this->mine)->create();
        Task::factory()->for($this->hidden)->create();
        $this->actingAsMember();

        $this->getJson('/api/tasks')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', (string) $visible->id);
    }

    public function test_members_only_see_activity_from_their_projects_and_the_team(): void
    {
        Activity::record($this->admin, 'created', 'Visible task', $this->mine->id);
        Activity::record($this->admin, 'created', 'Secret task', $this->hidden->id);
        Activity::record($this->admin, 'added', 'Someone'); // team-wide, no project
        $this->actingAsMember();

        $targets = collect($this->getJson('/api/activity')->assertOk()->json())->pluck('target')->all();

        $this->assertEqualsCanonicalizing(['Visible task', 'Someone'], $targets);
    }

    public function test_everyone_sees_the_whole_team(): void
    {
        $this->actingAsMember();

        $this->getJson('/api/members')->assertOk()->assertJsonCount(2);
    }

    /* ---------- projects ---------- */

    public function test_members_can_create_projects_and_are_always_added_to_them(): void
    {
        $this->actingAsMember();

        $res = $this->postJson('/api/projects', [
            'name' => 'Side project', 'color' => '#2563EB', 'status' => 'planning',
            'startDate' => '2026-01-01', 'dueDate' => '2026-02-01',
            'memberIds' => [(string) $this->admin->id], // forgot themselves
        ])->assertCreated();

        $this->assertContains((string) $this->member->id, $res->json('memberIds'));
    }

    public function test_members_can_edit_their_projects_but_cannot_leave_them_by_accident(): void
    {
        $this->actingAsMember();

        $res = $this->patchJson("/api/projects/{$this->mine->id}", ['name' => 'Renamed', 'memberIds' => [(string) $this->admin->id]])
            ->assertOk()
            ->assertJsonPath('name', 'Renamed');

        $this->assertContains((string) $this->member->id, $res->json('memberIds'));
    }

    public function test_members_cannot_edit_other_projects(): void
    {
        $this->actingAsMember();

        $this->patchJson("/api/projects/{$this->hidden->id}", ['name' => 'Hacked'])->assertForbidden();
        $this->assertSame('Hidden', $this->hidden->fresh()->name);
    }

    public function test_only_admins_delete_projects(): void
    {
        $this->actingAsMember();
        $this->deleteJson("/api/projects/{$this->mine->id}")->assertForbidden();
        $this->assertModelExists($this->mine);

        Sanctum::actingAs($this->admin);
        $this->deleteJson("/api/projects/{$this->mine->id}")->assertNoContent();
        $this->assertModelMissing($this->mine);
    }

    /* ---------- tasks ---------- */

    public function test_members_work_on_tasks_in_their_projects(): void
    {
        $this->actingAsMember();

        $id = $this->postJson('/api/tasks', $this->taskPayload($this->mine))->assertCreated()->json('id');
        $this->patchJson("/api/tasks/{$id}", ['status' => 'done'])->assertOk();
        $this->postJson("/api/tasks/{$id}/move", ['status' => 'review', 'index' => 0])->assertNoContent();
        $this->deleteJson("/api/tasks/{$id}")->assertNoContent();
    }

    public function test_members_cannot_touch_tasks_in_other_projects(): void
    {
        $task = Task::factory()->for($this->hidden)->create(['title' => 'Secret']);
        $this->actingAsMember();

        $this->postJson('/api/tasks', $this->taskPayload($this->hidden))->assertForbidden();
        $this->patchJson("/api/tasks/{$task->id}", ['title' => 'Changed'])->assertForbidden();
        $this->postJson("/api/tasks/{$task->id}/move", ['status' => 'done', 'index' => 0])->assertForbidden();
        $this->deleteJson("/api/tasks/{$task->id}")->assertForbidden();

        $this->assertSame('Secret', $task->fresh()->title);
        $this->assertSame('todo', $task->fresh()->status);
    }

    public function test_members_cannot_move_a_task_into_a_project_they_are_not_in(): void
    {
        $task = Task::factory()->for($this->mine)->create();
        $this->actingAsMember();

        $this->patchJson("/api/tasks/{$task->id}", ['projectId' => (string) $this->hidden->id])->assertForbidden();
        $this->assertSame($this->mine->id, $task->fresh()->project_id);
    }

    public function test_bulk_update_is_refused_if_any_task_is_outside_your_projects(): void
    {
        $own = Task::factory()->for($this->mine)->create();
        $other = Task::factory()->for($this->hidden)->create();
        $this->actingAsMember();

        $this->postJson('/api/tasks/bulk', ['ids' => [$own->id, $other->id], 'patch' => ['status' => 'done']])->assertForbidden();

        $this->assertSame('todo', $own->fresh()->status); // nothing changed
        $this->assertSame('todo', $other->fresh()->status);
    }

    /* ---------- team ---------- */

    public function test_members_cannot_add_or_remove_people(): void
    {
        $this->actingAsMember();

        $this->postJson('/api/members', ['name' => 'Someone', 'email' => 'someone@example.com', 'role' => 'Dev', 'color' => '#2563EB'])->assertForbidden();
        $this->deleteJson("/api/members/{$this->admin->id}")->assertForbidden();
        $this->assertModelExists($this->admin);
    }

    public function test_members_can_edit_only_their_own_profile(): void
    {
        $this->actingAsMember();

        $this->patchJson("/api/members/{$this->member->id}", ['role' => 'Lead'])->assertOk()->assertJsonPath('role', 'Lead');
        $this->patchJson("/api/members/{$this->admin->id}", ['role' => 'Intern'])->assertForbidden();
    }

    public function test_members_cannot_make_themselves_admin(): void
    {
        $this->actingAsMember();

        $this->patchJson("/api/members/{$this->member->id}", ['isAdmin' => true])->assertForbidden();
        $this->assertFalse($this->member->fresh()->is_admin);
    }

    public function test_admins_can_promote_and_demote(): void
    {
        Sanctum::actingAs($this->admin);

        $this->patchJson("/api/members/{$this->member->id}", ['isAdmin' => true])->assertOk()->assertJsonPath('isAdmin', true);
        $this->patchJson("/api/members/{$this->member->id}", ['isAdmin' => false])->assertOk()->assertJsonPath('isAdmin', false);
    }

    public function test_admins_can_add_another_admin_directly(): void
    {
        Sanctum::actingAs($this->admin);

        $this->postJson('/api/members', ['name' => 'Co Admin', 'email' => 'co@example.com', 'role' => 'Lead', 'color' => '#2563EB', 'isAdmin' => true])
            ->assertCreated()->assertJsonPath('isAdmin', true);
    }

    public function test_the_last_admin_cannot_be_demoted(): void
    {
        Sanctum::actingAs($this->admin);

        $this->patchJson("/api/members/{$this->admin->id}", ['isAdmin' => false])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'The team needs at least one admin.');
        $this->assertTrue($this->admin->fresh()->is_admin);
    }

    /* ---------- demo data ---------- */

    public function test_only_admins_restore_demo_data(): void
    {
        $this->actingAsMember();
        $this->postJson('/api/demo/reset')->assertForbidden();
        $this->assertModelExists($this->hidden);

        Sanctum::actingAs($this->admin);
        $this->postJson('/api/demo/reset')->assertNoContent();
    }

    public function test_in_the_demo_only_anas_is_admin(): void
    {
        $this->seed();

        $this->assertSame(['anas@plano.dev'], User::where('is_admin', true)->where('email', 'like', '%@plano.dev')->pluck('email')->all());
    }
}
