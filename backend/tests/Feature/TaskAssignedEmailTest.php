<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskAssigned;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Being given a task by someone else sends an email, in the language the recipient uses in the app. */
class TaskAssignedEmailTest extends TestCase
{
    use RefreshDatabase;

    private User $me;

    private User $mona;

    private Project $project;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->withoutDefer();
        Sanctum::actingAs($this->me = User::factory()->create(['name' => 'Anas Elsayed']));
        $this->mona = User::factory()->create(['name' => 'Mona Adel']);
        $this->project = Project::factory()->create(['name' => 'Souq']);
        $this->project->members()->attach([$this->me->id, $this->mona->id]);
    }

    private function createTask(?User $assignee): Task
    {
        $id = $this->postJson('/api/tasks', [
            'projectId' => (string) $this->project->id,
            'title' => 'Checkout page',
            'status' => 'todo',
            'priority' => 'high',
            'assigneeId' => $assignee ? (string) $assignee->id : null,
            'dueDate' => '2027-01-15',
        ])->assertCreated()->json('id');

        return Task::find($id);
    }

    public function test_the_assignee_gets_an_email_with_a_link_to_the_task(): void
    {
        $task = $this->createTask($this->mona);

        Notification::assertSentTo($this->mona, TaskAssigned::class, function (TaskAssigned $n) use ($task) {
            $mail = $n->toMail($this->mona);
            $this->assertSame('Anas Elsayed assigned you a task: Checkout page', $mail->subject);
            $this->assertSame("http://localhost:3000/projects/{$task->project_id}?task={$task->id}", $mail->actionUrl);
            $this->assertStringContainsString('Souq', implode(' ', $mail->introLines));

            return true;
        });
    }

    public function test_no_email_when_you_assign_yourself_or_nobody(): void
    {
        $this->createTask($this->me);
        $this->createTask(null);
        Notification::assertNothingSent();
    }

    public function test_reassigning_emails_the_new_assignee_once(): void
    {
        $task = $this->createTask(null);
        $this->patchJson("/api/tasks/{$task->id}", ['assigneeId' => (string) $this->mona->id])->assertOk();
        // Saving again without changing the assignee sends nothing more.
        $this->patchJson("/api/tasks/{$task->id}", ['title' => 'Checkout page v2', 'assigneeId' => (string) $this->mona->id])->assertOk();

        Notification::assertSentToTimes($this->mona, TaskAssigned::class, 1);
    }

    public function test_bulk_assigning_emails_each_task(): void
    {
        $a = $this->createTask(null);
        $b = $this->createTask(null);
        $this->postJson('/api/tasks/bulk', ['ids' => [$a->id, $b->id], 'patch' => ['assigneeId' => (string) $this->mona->id]])->assertNoContent();

        Notification::assertSentToTimes($this->mona, TaskAssigned::class, 2);
    }

    public function test_the_email_uses_the_language_the_member_last_used(): void
    {
        // Mona uses the app in Arabic; the middleware remembers that.
        Sanctum::actingAs($this->mona);
        $this->withHeader('Accept-Language', 'ar')->getJson('/api/me')->assertOk();
        $this->assertSame('ar', $this->mona->fresh()->locale);

        Sanctum::actingAs($this->me);
        $this->withHeader('Accept-Language', 'en')->postJson('/api/tasks', [
            'projectId' => (string) $this->project->id, 'title' => 'Checkout page', 'status' => 'todo',
            'priority' => 'high', 'assigneeId' => (string) $this->mona->id,
        ])->assertCreated();

        $mona = $this->mona->fresh();
        $this->assertSame('ar', $mona->preferredLocale());
        Notification::assertSentTo($mona, TaskAssigned::class, function (TaskAssigned $n) use ($mona) {
            app()->setLocale($mona->preferredLocale());
            $mail = $n->toMail($mona);
            app()->setLocale('en');
            $this->assertSame('أسند إليك Anas Elsayed مهمة: Checkout page', $mail->subject);

            return true;
        });
    }
}
