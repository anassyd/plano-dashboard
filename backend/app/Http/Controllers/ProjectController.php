<?php

namespace App\Http\Controllers;

use App\Http\Resources\ProjectResource;
use App\Models\Activity;
use App\Models\Attachment;
use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class ProjectController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return ProjectResource::collection(
            Project::visibleTo($request->user())->with('members:id')->latest('id')->get()
        );
    }

    public function show(Project $project): ProjectResource
    {
        // 404 rather than 403, so members can't tell which hidden projects exist.
        abort_unless(Gate::allows('view', $project), 404);

        return new ProjectResource($project->load('members:id'));
    }

    public function store(Request $request): ProjectResource
    {
        Gate::authorize('create', Project::class);
        $data = $this->validated($request);
        $data['member_ids'] = $this->keepSelf($request, $data['member_ids']);

        $project = DB::transaction(function () use ($data) {
            $project = Project::create(Arr::except($data, 'member_ids'));
            $project->members()->sync($data['member_ids']);

            return $project;
        });
        Activity::record($request->user(), 'created project', $project->name, $project->id);

        return new ProjectResource($project->load('members:id'));
    }

    public function update(Request $request, Project $project): ProjectResource
    {
        Gate::authorize('update', $project);
        $data = $this->validated($request, $project);
        if (isset($data['member_ids'])) {
            $data['member_ids'] = $this->keepSelf($request, $data['member_ids']);
        }

        DB::transaction(function () use ($project, $data) {
            $project->update(Arr::except($data, 'member_ids'));
            if (isset($data['member_ids'])) {
                $project->members()->sync($data['member_ids']);
                // People taken off the project can no longer see it, so their tasks there become unassigned.
                $project->tasks()->whereNotNull('assignee_id')->whereNotIn('assignee_id', $data['member_ids'])->update(['assignee_id' => null]);
            }
        });
        Activity::record($request->user(), 'updated project', $project->name, $project->id);

        return new ProjectResource($project->load('members:id'));
    }

    public function destroy(Request $request, Project $project): JsonResponse
    {
        Gate::authorize('delete', $project);
        DB::transaction(function () use ($project) {
            // Its history goes too: left behind without a project, members of other projects would see it.
            Activity::where('project_id', $project->id)->delete();
            Attachment::deleteFilesOf(Attachment::whereIn('task_id', $project->tasks()->select('id')));
            $project->delete(); // tasks and memberships cascade
        });
        Activity::record($request->user(), 'deleted project', $project->name, adminOnly: true);

        return response()->json(null, 204);
    }

    /** A member who creates or edits a project stays in it, so they can't lock themselves out. */
    private function keepSelf(Request $request, array $memberIds): array
    {
        $user = $request->user();
        $ids = array_map('intval', $memberIds);

        return $user->is_admin ? $ids : array_values(array_unique([...$ids, $user->id]));
    }

    /** Validates the camelCase body and returns database columns. */
    private function validated(Request $request, ?Project $project = null): array
    {
        $required = $project ? 'sometimes' : 'required';
        $v = $request->validate([
            'name' => [$required, 'string', 'min:3', 'max:60'],
            'description' => ['sometimes', 'nullable', 'string', 'max:400'],
            'color' => [$required, 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'status' => [$required, 'in:planning,active,on_hold,completed'],
            'startDate' => [$required, 'date_format:Y-m-d'],
            'dueDate' => [$required, 'date_format:Y-m-d'],
            'memberIds' => [$required, 'array', 'min:1'],
            'memberIds.*' => ['integer', 'exists:users,id'],
        ]);

        $start = $v['startDate'] ?? $project?->start_date->format('Y-m-d');
        $due = $v['dueDate'] ?? $project?->due_date->format('Y-m-d');
        if ($start && $due && $due < $start) {
            throw \Illuminate\Validation\ValidationException::withMessages(['dueDate' => __('Due date must be after the start date')]);
        }

        $map = ['name' => 'name', 'description' => 'description', 'color' => 'color', 'status' => 'status',
            'startDate' => 'start_date', 'dueDate' => 'due_date', 'memberIds' => 'member_ids'];
        $data = [];
        foreach ($map as $in => $column) {
            if (array_key_exists($in, $v)) {
                $data[$column] = $v[$in];
            }
        }
        if (array_key_exists('description', $data)) {
            $data['description'] = trim($data['description'] ?? '');
        }

        return $data;
    }
}
