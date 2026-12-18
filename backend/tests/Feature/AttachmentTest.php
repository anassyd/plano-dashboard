<?php

namespace Tests\Feature;

use App\Models\Attachment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/** Files on tasks: only members of the task's project can see, add or remove them. */
class AttachmentTest extends TestCase
{
    use RefreshDatabase;

    private User $member;

    private User $outsider;

    private Task $task;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        $this->member = User::factory()->create();
        $this->outsider = User::factory()->create();
        $project = Project::factory()->create();
        $project->members()->attach($this->member);
        $this->task = Task::factory()->for($project)->create();
    }

    private function upload(UploadedFile $file): \Illuminate\Testing\TestResponse
    {
        return $this->post("/api/tasks/{$this->task->id}/attachments", ['file' => $file], ['Accept' => 'application/json']);
    }

    public function test_a_member_uploads_lists_downloads_and_deletes_a_file(): void
    {
        Sanctum::actingAs($this->member);

        $res = $this->upload(UploadedFile::fake()->create('Spec v2.pdf', 120, 'application/pdf'))
            ->assertCreated()
            ->assertJsonPath('name', 'Spec v2.pdf')
            ->assertJsonPath('mime', 'application/pdf')
            ->assertJsonPath('uploaderId', (string) $this->member->id);
        $id = $res->json('id');
        $path = Attachment::find($id)->path;
        Storage::disk('local')->assertExists($path);
        $this->assertStringStartsWith('attachments/', $path);
        $this->assertStringNotContainsString('Spec', $path); // stored under a random name

        $this->getJson("/api/tasks/{$this->task->id}/attachments")->assertOk()->assertJsonCount(1);
        $this->getJson('/api/tasks')->assertJsonPath('0.attachmentCount', 1);
        $this->assertDatabaseHas('activities', ['verb' => 'attached a file to', 'target' => $this->task->title]);

        $download = $this->get("/api/attachments/{$id}")->assertOk();
        $this->assertSame('application/octet-stream', $download->headers->get('Content-Type'));
        $this->assertSame('nosniff', $download->headers->get('X-Content-Type-Options'));
        $this->assertStringContainsString('attachment;', $download->headers->get('Content-Disposition'));

        $this->deleteJson("/api/attachments/{$id}")->assertNoContent();
        Storage::disk('local')->assertMissing($path);
        $this->assertDatabaseCount('attachments', 0);
    }

    public function test_someone_outside_the_project_cannot_see_or_touch_its_files(): void
    {
        Sanctum::actingAs($this->member);
        $id = $this->upload(UploadedFile::fake()->create('notes.txt', 1))->json('id');

        Sanctum::actingAs($this->outsider);
        $this->getJson("/api/tasks/{$this->task->id}/attachments")->assertForbidden();
        $this->get("/api/attachments/{$id}", ['Accept' => 'application/json'])->assertForbidden();
        $this->upload(UploadedFile::fake()->create('x.txt', 1))->assertForbidden();
        $this->deleteJson("/api/attachments/{$id}")->assertForbidden();
        $this->assertDatabaseCount('attachments', 1);
    }

    public function test_an_admin_can_reach_any_projects_files(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->upload(UploadedFile::fake()->create('a.txt', 1))->assertCreated();
    }

    public function test_files_over_the_limit_are_refused(): void
    {
        Sanctum::actingAs($this->member);
        $this->upload(UploadedFile::fake()->create('huge.zip', Attachment::maxKb() + 1))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('file');
        $this->assertDatabaseCount('attachments', 0);
    }

    public function test_a_task_holds_at_most_twenty_files(): void
    {
        Sanctum::actingAs($this->member);
        for ($i = 0; $i < Attachment::MAX_PER_TASK; $i++) {
            $this->upload(UploadedFile::fake()->create("f{$i}.txt", 1))->assertCreated();
        }
        $this->upload(UploadedFile::fake()->create('one-more.txt', 1))->assertUnprocessable()->assertJsonValidationErrors('file');
    }

    public function test_the_stored_name_drops_any_folders_from_the_uploaded_name(): void
    {
        Sanctum::actingAs($this->member);
        $this->upload(UploadedFile::fake()->create('../../etc/passwd', 1))->assertCreated()->assertJsonPath('name', 'passwd');
    }

    public function test_deleting_a_task_or_project_removes_the_files_from_disk(): void
    {
        Sanctum::actingAs($this->member);
        $first = Attachment::find($this->upload(UploadedFile::fake()->create('a.txt', 1))->json('id'))->path;
        $this->deleteJson("/api/tasks/{$this->task->id}")->assertNoContent();
        Storage::disk('local')->assertMissing($first);

        $task = Task::factory()->for($this->task->project)->create();
        $this->task = $task;
        $second = Attachment::find($this->upload(UploadedFile::fake()->create('b.txt', 1))->json('id'))->path;
        Sanctum::actingAs(User::factory()->admin()->create()); // only admins delete projects
        $this->deleteJson("/api/projects/{$task->project_id}")->assertNoContent();
        Storage::disk('local')->assertMissing($second);
        $this->assertDatabaseCount('attachments', 0);
    }
}
