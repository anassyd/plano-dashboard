<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Activity extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return ['created_at' => 'datetime', 'admin_only' => 'boolean'];
    }

    /** Records something a member did, for the activity feed. */
    public static function record(User $user, string $verb, string $target = '', ?int $projectId = null, bool $adminOnly = false): void
    {
        static::create([
            'user_id' => $user->id,
            'verb' => $verb,
            'target' => $target,
            'project_id' => $projectId,
            'admin_only' => $adminOnly,
        ]);
    }

    /** What the user may see: everything for admins; otherwise team-wide events and events in their projects. */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if ($user->is_admin) {
            return;
        }
        $query->where('admin_only', false)->where(fn ($q) => $q
            ->whereNull('project_id')
            ->orWhereIn('project_id', Project::visibleTo($user)->select('id')));
    }
}
