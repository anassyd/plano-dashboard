<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;

/**
 * Members work only inside projects they belong to. Admins pass every check (see AppServiceProvider).
 * Task permissions follow the task's project, so TaskController asks this policy too.
 */
class ProjectPolicy
{
    public function view(User $user, Project $project): bool
    {
        return $project->hasMember($user);
    }

    public function create(User $user): bool
    {
        return true;
    }

    /** Edit the project and create, edit, move or delete its tasks. */
    public function update(User $user, Project $project): bool
    {
        return $project->hasMember($user);
    }

    public function delete(User $user, Project $project): bool
    {
        return false; // admins only
    }
}
