<?php

namespace App\Http\Controllers;

use App\Http\Resources\TaskResource;
use App\Models\Activity;
use App\Models\Attachment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Notifications\TaskAssigned;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

use function Illuminate\Support\defer;

class TaskController extends Controller
{
    private const STATUSES = 'in:todo,in_progress,review,done';

    public function index(Request $request): AnonymousResourceCollection
    {
        return TaskResource::collection(
            Task::whereIn('project_id', Project::visibleTo($request->user())->select('id'))->withCount('attachments')->orderBy('position')->get()
        );
    }

    public function store(Request $request): TaskResource
    {
        $data = $this->validated($request);
        $this->authorizeProject($data['project_id']);
        $this->ensureAssignable($data['assignee_id'] ?? null, $data['project_id']);
        $task = new Task($data);
        $task->position = (int) Task::max('position') + 1;
        $task->completed_at = $task->status === 'done' ? now() : null;
        $task->save();
        Activity::record($request->user(), 'created', $task->title, $task->project_id);
        $this->emailAssignee($task, $request->user());

        return new TaskResource($task);
    }

    public function update(Request $request, Task $task): TaskResource
    {
        $this->authorizeProject($task->project_id);
        $data = $this->validated($request, $task);
        if (isset($data['project_id']) && $data['project_id'] != $task->project_id) {
            $this->authorizeProject($data['project_id']); // moving it to another project
        }
        if (array_key_exists('assignee_id', $data) || isset($data['project_id'])) {
            $this->ensureAssignable(
                array_key_exists('assignee_id', $data) ? $data['assignee_id'] : $task->assignee_id,
                $data['project_id'] ?? $task->project_id,
            );
        }
        $before = $task->status;
        $assigneeBefore = $task->assignee_id;
        if (isset($data['status'])) {
            $task->setStatus($data['status']);
            unset($data['status']);
        }
        $task->fill($data)->save();

        if ($task->status !== $before) {
            Activity::record($request->user(), Task::moveVerb($task->status), $task->title, $task->project_id);
        }
        if ((int) $task->assignee_id !== (int) $assigneeBefore) {
            $this->emailAssignee($task, $request->user());
        }

        return new TaskResource($task->loadCount('attachments'));
    }

    /** Moves a task to a Kanban column and position, renumbering that column. */
    public function move(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProject($task->project_id);
        $data = $request->validate([
            'status' => ['required', self::STATUSES],
            'index' => ['required', 'integer', 'min:0'],
        ]);
        $before = $task->status;

        DB::transaction(function () use ($task, $data) {
            $column = Task::where('project_id', $task->project_id)
                ->where('status', $data['status'])
                ->whereKeyNot($task->id)
                ->orderBy('position')
                ->get();
            $task->setStatus($data['status']);
            $column->splice(min($data['index'], $column->count()), 0, [$task]);

            foreach ($column->values() as $i => $t) {
                $t->position = $i;
                $t->save(); // only writes rows that actually changed
            }
        });

        if ($task->status !== $before) {
            Activity::record($request->user(), Task::moveVerb($task->status), $task->title, $task->project_id);
        }

        return response()->json(null, 204);
    }

    public function bulk(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
            'patch' => ['required', 'array'],
            'patch.status' => ['sometimes', self::STATUSES],
            'patch.priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'patch.assigneeId' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
        ]);
        $patch = $data['patch'];

        $tasks = Task::whereKey($data['ids'])->get();
        $tasks->pluck('project_id')->unique()->each(fn ($id) => $this->authorizeProject($id));
        if (array_key_exists('assigneeId', $patch)) {
            $tasks->pluck('project_id')->unique()->each(fn ($id) => $this->ensureAssignable($patch['assigneeId'], $id));
        }
        $reassigned = [];
        DB::transaction(function () use ($tasks, $patch, &$reassigned) {
            foreach ($tasks as $task) {
                if (isset($patch['status'])) {
                    $task->setStatus($patch['status']);
                }
                if (isset($patch['priority'])) {
                    $task->priority = $patch['priority'];
                }
                if (array_key_exists('assigneeId', $patch)) {
                    if ((int) $task->assignee_id !== (int) $patch['assigneeId']) {
                        $reassigned[] = $task;
                    }
                    $task->assignee_id = $patch['assigneeId'];
                }
                $task->save();
            }
        });

        foreach ($reassigned as $task) {
            $this->emailAssignee($task, $request->user());
        }
        $n = $tasks->count();
        Activity::record($request->user(), ($patch['status'] ?? null) === 'done' ? "completed {$n} tasks" : "updated {$n} tasks");

        return response()->json(null, 204);
    }

    public function destroy(Request $request, Task $task): JsonResponse
    {
        $this->authorizeProject($task->project_id);
        Attachment::deleteFilesOf($task->attachments()->getQuery());
        $task->delete();
        Activity::record($request->user(), 'deleted', $task->title, $task->project_id);

        return response()->json(null, 204);
    }

    /**
     * Emails the new assignee, unless they assigned it to themselves. Sent after the response, so a slow mail
     * server never slows down the app.
     */
    private function emailAssignee(Task $task, User $by): void
    {
        $assignee = $task->assignee_id ? User::find($task->assignee_id) : null;
        if ($assignee && ! $assignee->is($by)) {
            defer(fn () => $assignee->notify(new TaskAssigned($task, $by)));
        }
    }

    /** Tasks follow their project: you need to be able to edit the project (see ProjectPolicy::update). */
    private function authorizeProject(int|string $projectId): void
    {
        Gate::authorize('update', Project::findOrFail($projectId));
    }

    /**
     * A task can only be assigned to a member of its project, otherwise the assignee could not even see it.
     */
    private function ensureAssignable(int|string|null $assigneeId, int|string $projectId): void
    {
        if ($assigneeId === null) {
            return;
        }
        $isMember = Project::whereKey($projectId)->whereHas('members', fn ($q) => $q->whereKey($assigneeId))->exists();
        if (! $isMember) {
            throw ValidationException::withMessages(['assigneeId' => __('The assignee must be a member of this project.')]);
        }
    }

    /** Validates the camelCase body and returns database columns. */
    private function validated(Request $request, ?Task $task = null): array
    {
        $required = $task ? 'sometimes' : 'required';
        $v = $request->validate([
            'projectId' => [$required, 'integer', 'exists:projects,id'],
            'title' => [$required, 'string', 'min:3', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'status' => [$required, self::STATUSES],
            'priority' => [$required, 'in:low,medium,high,urgent'],
            'assigneeId' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'dueDate' => ['sometimes', 'nullable', 'date_format:Y-m-d'],
            'subtasks' => ['sometimes', 'array', 'max:50'],
            'subtasks.*.id' => ['required', 'string', 'max:40'],
            'subtasks.*.title' => ['required', 'string', 'max:200'],
            'subtasks.*.done' => ['required', 'boolean'],
        ]);

        $map = ['projectId' => 'project_id', 'title' => 'title', 'description' => 'description', 'status' => 'status',
            'priority' => 'priority', 'assigneeId' => 'assignee_id', 'dueDate' => 'due_date', 'subtasks' => 'subtasks'];
        $data = [];
        foreach ($map as $in => $column) {
            if (array_key_exists($in, $v)) {
                $data[$column] = $v[$in];
            }
        }
        if (array_key_exists('description', $data)) {
            $data['description'] = trim($data['description'] ?? '');
        }
        if (isset($data['subtasks'])) {
            $data['subtasks'] = array_map(fn ($s) => ['id' => $s['id'], 'title' => $s['title'], 'done' => (bool) $s['done']], $data['subtasks']);
        }

        return $data;
    }
}
