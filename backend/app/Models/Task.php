<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    use HasFactory;

    public const STATUS_LABELS = [
        'todo' => 'To do',
        'in_progress' => 'In progress',
        'review' => 'In review',
        'done' => 'Done',
    ];

    protected $guarded = ['id'];

    protected $attributes = ['subtasks' => '[]', 'description' => ''];

    protected function casts(): array
    {
        return [
            'due_date' => 'date:Y-m-d',
            'subtasks' => 'array',
            'completed_at' => 'datetime',
            'position' => 'integer',
        ];
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    public function attachments(): HasMany
    {
        return $this->hasMany(Attachment::class);
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    /** Changes the status and keeps completed_at in step with it. */
    public function setStatus(string $status): void
    {
        if ($status === $this->status) {
            return;
        }
        $this->status = $status;
        $this->completed_at = $status === 'done' ? now() : null;
    }

    /** Activity verb for a status change: "completed" or "moved to In review". */
    public static function moveVerb(string $status): string
    {
        return $status === 'done' ? 'completed' : 'moved to '.self::STATUS_LABELS[$status];
    }
}
