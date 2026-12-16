<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProjectTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs($this->user = User::factory()->create());
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'name' => 'Website redesign',
            'description' => 'New look',
            'color' => '#2563EB',
            'status' => 'active',
            'startDate' => '2026-01-01',
            'dueDate' => '2026-02-01',
            'memberIds' => [(string) $this->user->id],
        ], $overrides);
    }

    public function test_it_lists_projects_in_the_shape_the_frontend_expects(): void
    {
        $project = Project::factory()->create(['start_date' => '2026-01-01', 'due_date' => '2026-03-01']);
        $project->members()->attach($this->user);

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', (string) $project->id)
            ->assertJsonPath('0.startDate', '2026-01-01')
            ->assertJsonPath('0.dueDate', '2026-03-01')
            ->assertJsonPath('0.memberIds', [(string) $this->user->id])
            ->assertJsonStructure([['id', 'name', 'description', 'color', 'status', 'startDate', 'dueDate', 'memberIds', 'createdAt']]);
    }

    public function test_it_creates_a_project_with_members_and_logs_it(): void
    {
        $other = User::factory()->create();

        $res = $this->postJson('/api/projects', $this->payload(['memberIds' => [(string) $this->user->id, (string) $other->id]]));

        $res->assertCreated()->assertJsonPath('name', 'Website redesign');
        $this->assertEqualsCanonicalizing([(string) $this->user->id, (string) $other->id], $res->json('memberIds'));
        $this->assertDatabaseHas('activities', ['verb' => 'created project', 'target' => 'Website redesign', 'user_id' => $this->user->id]);
    }

    public function test_it_validates_a_new_project(): void
    {
        $this->postJson('/api/projects', $this->payload(['name' => 'ab', 'status' => 'unknown', 'color' => 'red', 'memberIds' => []]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'status', 'color', 'memberIds']);
    }

    public function test_due_date_cannot_be_before_start_date(): void
    {
        $this->postJson('/api/projects', $this->payload(['startDate' => '2026-02-01', 'dueDate' => '2026-01-01']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('dueDate');
    }

    public function test_members_must_exist(): void
    {
        $this->postJson('/api/projects', $this->payload(['memberIds' => ['999']]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('memberIds.0');
    }

    public function test_it_updates_only_the_fields_sent(): void
    {
        $project = Project::factory()->create(['name' => 'Old name', 'status' => 'planning']);
        $project->members()->attach($this->user);

        $this->patchJson("/api/projects/{$project->id}", ['status' => 'on_hold'])
            ->assertOk()
            ->assertJsonPath('status', 'on_hold')
            ->assertJsonPath('name', 'Old name')
            ->assertJsonPath('memberIds', [(string) $this->user->id]);
    }

    public function test_an_update_cannot_move_the_due_date_before_the_saved_start_date(): void
    {
        $project = Project::factory()->create(['start_date' => '2026-05-01', 'due_date' => '2026-06-01']);
        $project->members()->attach($this->user);

        $this->patchJson("/api/projects/{$project->id}", ['dueDate' => '2026-04-01'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('dueDate');
    }

    public function test_deleting_a_project_deletes_its_tasks(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $project = Project::factory()->create();
        Task::factory()->count(3)->for($project)->create();

        $this->deleteJson("/api/projects/{$project->id}")->assertNoContent();

        $this->assertModelMissing($project);
        $this->assertSame(0, Task::count());
    }

    public function test_a_missing_project_returns_404(): void
    {
        $this->getJson('/api/projects/999')->assertNotFound();
    }
}
