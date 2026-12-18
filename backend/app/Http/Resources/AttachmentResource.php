<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Attachment — matches the Attachment type in frontend/src/lib/types.ts */
class AttachmentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'taskId' => (string) $this->task_id,
            'uploaderId' => $this->user_id ? (string) $this->user_id : null,
            'name' => $this->name,
            'size' => $this->size,
            'mime' => $this->mime,
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
