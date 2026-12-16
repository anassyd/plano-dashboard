<?php

namespace App\Policies;

use App\Models\User;

/**
 * Who can manage team members. Admins pass every check (see AppServiceProvider).
 */
class UserPolicy
{
    /** Add a member from the Team page. */
    public function create(User $user): bool
    {
        return false; // admins only
    }

    /** Edit a profile: members can edit their own. */
    public function update(User $user, User $member): bool
    {
        return $user->is($member);
    }

    public function delete(User $user, User $member): bool
    {
        return false; // admins only
    }
}
