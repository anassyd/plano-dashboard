<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class TaskTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs($this->user = User::factory()->create());
        $this->project = Project::factory()->create();
        $this->project->members()->attach($this->user); // members can work on tasks in their projects
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'projectId' => (string) $this->project->id,
            'title' => 'Write the API docs',
            'description' => '',
            'status' => 'todo',
            'priority' => 'high',
            'assigneeId' => (string) $this->user->id,
            'dueDate' => '2026-12-31',
            'subtasks' => [],
        ], $overrides);
    }

    /** Ids of a project's tasks in one column, in board order. */
    private function column(string $status): array
    {
        return Task::where('project_id', $this->project->id)->where('status', $status)
            ->orderBy('position')->pluck('id')->all();
    }

    public function test_it_lists_tasks_ordered_by_position(): void
    {
        $b = Task::factory()->for($this->project)->create(['position' => 1]);
        $a = Task::factory()->for($this->project)->create(['position' => 0]);

        $this->getJson('/api/tasks')
            ->assertOk()
            ->assertJsonPath('0.id', (string) $a->id)
            ->assertJsonPath('1.id', (string) $b->id)
            ->assertJsonStructure([['id', 'projectId', 'title', 'description', 'status', 'priority', 'assigneeId', 'dueDate', 'order', 'subtasks', 'createdAt', 'completedAt']]);
    }

    public function test_it_creates_a_task_at_the_end(): void
    {
        Task::factory()->for($this->project)->create(['position' => 4]);

        $this->postJson('/api/tasks', $this->payload())
            ->assertCreated()
            ->assertJsonPath('title', 'Write the API docs')
            ->assertJsonPath('assigneeId', (string) $this->user->id)
            ->assertJsonPath('dueDate', '2026-12-31')
            ->assertJsonPath('order', 5)
            ->assertJsonPath('completedAt', null);

        $this->assertDatabaseHas('activities', ['verb' => 'created', 'target' => 'Write the API docs']);
    }

    public function test_a_task_created_as_done_gets_a_completed_date(): void
    {
        $this->postJson('/api/tasks', $this->payload(['status' => 'done']))
            ->assertCreated()
            ->assertJsonPath('completedAt', fn ($v) => $v !== null);
    }

    public function test_it_validates_a_new_task(): void
    {
        $this->postJson('/api/tasks', $this->payload([
            'title' => 'ab',
            'projectId' => '999',
            'status' => 'later',
            'priority' => 'whenever',
            'assigneeId' => '999',
            'dueDate' => '31/12/2026',
        ]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['title', 'projectId', 'status', 'priority', 'assigneeId', 'dueDate']);
    }

    public function test_assignee_and_due_date_are_optional(): void
    {
        $this->postJson('/api/tasks', $this->payload(['assigneeId' => null, 'dueDate' => null]))
            ->assertCreated()
            ->assertJsonPath('assigneeId', null)
            ->assertJsonPath('dueDate', null);
    }

    public function test_marking_a_task_done_sets_completed_at_and_logs_it(): void
    {
        $task = Task::factory()->for($this->project)->create(['title' => 'Ship it']);

        $this->patchJson("/api/tasks/{$task->id}", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('status', 'done')
            ->assertJsonPath('completedAt', fn ($v) => $v !== null);
        $this->assertDatabaseHas('activities', ['verb' => 'completed', 'target' => 'Ship it']);

        $this->patchJson("/api/tasks/{$task->id}", ['status' => 'review'])
            ->assertOk()
            ->assertJsonPath('completedAt', null);
        $this->assertDatabaseHas('activities', ['verb' => 'moved to In review']);
    }

    public function test_editing_without_a_status_change_does_not_log_a_move(): void
    {
        $task = Task::factory()->for($this->project)->create();

        $this->patchJson("/api/tasks/{$task->id}", ['title' => 'Better title', 'priority' => 'urgent'])
            ->assertOk()
            ->assertJsonPath('title', 'Better title')
            ->assertJsonPath('priority', 'urgent');
        $this->assertDatabaseCount('activities', 0);
    }

    public function test_it_saves_subtasks(): void
    {
        $task = Task::factory()->for($this->project)->create();
        $subtasks = [['id' => 's1', 'title' => 'Draft', 'done' => true], ['id' => 's2', 'title' => 'Review', 'done' => false]];

        $this->patchJson("/api/tasks/{$task->id}", ['subtasks' => $subtasks])
            ->assertOk()
            ->assertJsonPath('subtasks', $subtasks);

        $this->patchJson("/api/tasks/{$task->id}", ['subtasks' => [['id' => 's1', 'title' => 'No done flag']]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('subtasks.0.done');
    }

    public function test_moving_a_task_reorders_the_target_column(): void
    {
        [$a, $b, $c] = Task::factory()->count(3)->for($this->project)->sequence(
            ['position' => 0], ['position' => 1], ['position' => 2],
        )->create(['status' => 'in_progress']);
        $moving = Task::factory()->for($this->project)->create(['status' => 'todo', 'title' => 'Moving']);

        $this->postJson("/api/tasks/{$moving->id}/move", ['status' => 'in_progress', 'index' => 1])->assertNoContent();

        $this->assertSame([$a->id, $moving->id, $b->id, $c->id], $this->column('in_progress'));
        $this->assertSame([], $this->column('todo'));
        $this->assertDatabaseHas('activities', ['verb' => 'moved to In progress', 'target' => 'Moving']);
    }

    public function test_moving_within_a_column_does_not_log_activity(): void
    {
        [$a, $b, $c] = Task::factory()->count(3)->for($this->project)->sequence(
            ['position' => 0], ['position' => 1], ['position' => 2],
        )->create();

        $this->postJson("/api/tasks/{$a->id}/move", ['status' => 'todo', 'index' => 2])->assertNoContent();

        $this->assertSame([$b->id, $c->id, $a->id], $this->column('todo'));
        $this->assertDatabaseCount('activities', 0);
    }

    public function test_an_index_past_the_end_puts_the_task_last(): void
    {
        $existing = Task::factory()->for($this->project)->create(['status' => 'done']);
        $moving = Task::factory()->for($this->project)->create();

        $this->postJson("/api/tasks/{$moving->id}/move", ['status' => 'done', 'index' => 99])->assertNoContent();

        $this->assertSame([$existing->id, $moving->id], $this->column('done'));
        $this->assertNotNull($moving->fresh()->completed_at);
    }

    public function test_moving_does_not_touch_other_projects(): void
    {
        $other = Task::factory()->create(['status' => 'review', 'position' => 0]); // different project
        $moving = Task::factory()->for($this->project)->create();

        $this->postJson("/api/tasks/{$moving->id}/move", ['status' => 'review', 'index' => 0])->assertNoContent();

        $this->assertSame(0, $other->fresh()->position);
        $this->assertSame(0, $moving->fresh()->position);
    }

    public function test_bulk_mark_done(): void
    {
        $tasks = Task::factory()->count(2)->for($this->project)->create();
        $untouched = Task::factory()->for($this->project)->create();
        $alreadyDone = Task::factory()->for($this->project)->create(['status' => 'done', 'completed_at' => '2026-01-01 10:00:00']);

        $ids = [...$tasks->pluck('id')->map(fn ($id) => (string) $id), (string) $alreadyDone->id];
        $this->postJson('/api/tasks/bulk', ['ids' => $ids, 'patch' => ['status' => 'done']])->assertNoContent();

        foreach ($tasks as $task) {
            $this->assertSame('done', $task->fresh()->status);
            $this->assertNotNull($task->fresh()->completed_at);
        }
        $this->assertSame('todo', $untouched->fresh()->status);
        $this->assertSame('2026-01-01', $alreadyDone->fresh()->completed_at->format('Y-m-d')); // keeps its original date
        $this->assertDatabaseHas('activities', ['verb' => 'completed 3 tasks']);
    }

    public function test_deleting_a_task(): void
    {
        $task = Task::factory()->for($this->project)->create();

        $this->deleteJson("/api/tasks/{$task->id}")->assertNoContent();

        $this->assertModelMissing($task);
        $this->getJson("/api/tasks/{$task->id}/move")->assertStatus(405);
        $this->patchJson("/api/tasks/{$task->id}", ['title' => 'Gone task'])->assertNotFound();
    }
}
