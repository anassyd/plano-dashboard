<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A task's assignee must belong to its project; otherwise the project is hidden from them and so is the task.
 */
class AssigneeTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $teammate;  // in the project

    private User $outsider;  // not in the project

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs($this->me = User::factory()->create());
        $this->teammate = User::factory()->create();
        $this->outsider = User::factory()->create();
        $this->project = Project::factory()->create();
        $this->project->members()->attach([$this->me->id, $this->teammate->id]);
    }

    private function create(?User $assignee): \Illuminate\Testing\TestResponse
    {
        return $this->postJson('/api/tasks', [
            'projectId' => (string) $this->project->id,
            'title' => 'Some task',
            'status' => 'todo',
            'priority' => 'low',
            'assigneeId' => $assignee ? (string) $assignee->id : null,
        ]);
    }

    public function test_tasks_can_be_assigned_to_project_members(): void
    {
        $this->create($this->teammate)->assertCreated()->assertJsonPath('assigneeId', (string) $this->teammate->id);
        $this->create(null)->assertCreated();
    }

    public function test_tasks_cannot_be_assigned_to_someone_outside_the_project(): void
    {
        $this->create($this->outsider)
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['assigneeId' => 'The assignee must be a member of this project.']);
    }

    public function test_reassigning_to_an_outsider_is_refused(): void
    {
        $task = Task::factory()->for($this->project)->create(['assignee_id' => $this->teammate->id]);

        $this->patchJson("/api/tasks/{$task->id}", ['assigneeId' => (string) $this->outsider->id])->assertUnprocessable();
        $this->assertSame($this->teammate->id, $task->fresh()->assignee_id);
    }

    public function test_moving_a_task_to_a_project_its_assignee_is_not_in_is_refused(): void
    {
        $other = Project::factory()->create();
        $other->members()->attach($this->me); // I can edit it, the teammate isn't in it
        $task = Task::factory()->for($this->project)->create(['assignee_id' => $this->teammate->id]);

        $this->patchJson("/api/tasks/{$task->id}", ['projectId' => (string) $other->id])->assertUnprocessable();

        // Moving it together with a new assignee who is in that project works.
        $this->patchJson("/api/tasks/{$task->id}", ['projectId' => (string) $other->id, 'assigneeId' => (string) $this->me->id])->assertOk();
    }

    public function test_bulk_assign_checks_every_project(): void
    {
        $task = Task::factory()->for($this->project)->create();

        $this->postJson('/api/tasks/bulk', ['ids' => [$task->id], 'patch' => ['assigneeId' => (string) $this->outsider->id]])->assertUnprocessable();
        $this->postJson('/api/tasks/bulk', ['ids' => [$task->id], 'patch' => ['assigneeId' => (string) $this->teammate->id]])->assertNoContent();

        $this->assertSame($this->teammate->id, $task->fresh()->assignee_id);
    }

    public function test_removing_someone_from_a_project_unassigns_their_tasks_there(): void
    {
        $theirs = Task::factory()->for($this->project)->create(['assignee_id' => $this->teammate->id]);
        $mine = Task::factory()->for($this->project)->create(['assignee_id' => $this->me->id]);
        $elsewhere = Project::factory()->create();
        $elsewhere->members()->attach([$this->me->id, $this->teammate->id]);
        $theirsElsewhere = Task::factory()->for($elsewhere)->create(['assignee_id' => $this->teammate->id]);

        $this->patchJson("/api/projects/{$this->project->id}", ['memberIds' => [(string) $this->me->id]])->assertOk();

        $this->assertNull($theirs->fresh()->assignee_id);
        $this->assertSame($this->me->id, $mine->fresh()->assignee_id);
        $this->assertSame($this->teammate->id, $theirsElsewhere->fresh()->assignee_id); // other projects untouched
    }
}
