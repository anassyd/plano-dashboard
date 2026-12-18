<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Task — matches the Task type in frontend/src/lib/types.ts */
class TaskResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'projectId' => (string) $this->project_id,
            'title' => $this->title,
            'description' => $this->description,
            'status' => $this->status,
            'priority' => $this->priority,
            'assigneeId' => $this->assignee_id ? (string) $this->assignee_id : null,
            'dueDate' => $this->due_date?->format('Y-m-d'),
            'order' => $this->position,
            'subtasks' => $this->subtasks ?? [],
            'attachmentCount' => $this->attachments_count ?? 0,
            'createdAt' => $this->created_at->toISOString(),
            'completedAt' => $this->completed_at?->toISOString(),
        ];
    }
}
