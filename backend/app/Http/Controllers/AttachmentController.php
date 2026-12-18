<?php

namespace App\Http\Controllers;

use App\Http\Resources\AttachmentResource;
use App\Models\Activity;
use App\Models\Attachment;
use App\Models\Task;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Files on tasks. Like the task itself: members of the project see them, upload and delete them.
 */
class AttachmentController extends Controller
{
    public function index(Task $task): AnonymousResourceCollection
    {
        Gate::authorize('view', $task->project);

        return AttachmentResource::collection($task->attachments()->oldest('id')->get());
    }

    /** multipart/form-data with one "file" field. */
    public function store(Request $request, Task $task): JsonResponse
    {
        Gate::authorize('update', $task->project);
        $maxKb = Attachment::maxKb();
        $request->validate(
            ['file' => ['required', 'file', "max:{$maxKb}"]],
            [
                'file.max' => __('The file is too big. The limit is :mb MB.', ['mb' => round($maxKb / 1024, 1)]),
                // PHP rejected it before Laravel saw it (bigger than upload_max_filesize).
                'file.uploaded' => __('The file is too big. The limit is :mb MB.', ['mb' => round($maxKb / 1024, 1)]),
            ],
        );
        if ($task->attachments()->count() >= Attachment::MAX_PER_TASK) {
            throw ValidationException::withMessages(['file' => __('A task can have at most :n files.', ['n' => Attachment::MAX_PER_TASK])]);
        }

        $file = $request->file('file');
        $attachment = $task->attachments()->create([
            'user_id' => $request->user()->id,
            // Only the last part of the name, and never used as a path: the file is stored under a random name.
            'name' => mb_substr(basename(str_replace('\\', '/', $file->getClientOriginalName())), 0, 200) ?: 'file',
            'size' => $file->getSize(),
            'mime' => $file->getClientMimeType() ?: 'application/octet-stream',
            'path' => $file->store(Attachment::DIR, 'local'),
        ]);
        Activity::record($request->user(), 'attached a file to', $task->title, $task->project_id);

        return (new AttachmentResource($attachment))->response()->setStatusCode(201);
    }

    /**
     * Downloads the file. Always as a download with a generic type, so a browser never runs an uploaded
     * HTML or SVG file as a page of this site.
     */
    public function download(Attachment $attachment): StreamedResponse
    {
        Gate::authorize('view', $attachment->task->project);

        return Storage::disk('local')->download($attachment->path, $attachment->name, [
            'Content-Type' => 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function destroy(Request $request, Attachment $attachment): JsonResponse
    {
        $task = $attachment->task;
        Gate::authorize('update', $task->project);
        Storage::disk('local')->delete($attachment->path);
        $attachment->delete();

        return response()->json(null, 204);
    }
}
