<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Activity — matches the Activity type in frontend/src/lib/types.ts */
class ActivityResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'memberId' => (string) $this->user_id,
            'verb' => $this->verb,
            'target' => $this->target,
            'projectId' => $this->when($this->project_id !== null, fn () => (string) $this->project_id),
            'createdAt' => $this->created_at->toISOString(),
        ];
    }
}
