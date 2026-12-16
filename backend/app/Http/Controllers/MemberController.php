<?php

namespace App\Http\Controllers;

use App\Http\Resources\MemberResource;
use App\Models\Activity;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class MemberController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return MemberResource::collection(User::orderBy('id')->get());
    }

    public function store(Request $request): MemberResource
    {
        Gate::authorize('create', User::class);
        $member = new User($this->validated($request));
        $member->is_admin = $request->boolean('isAdmin');
        $member->save();
        Activity::record($request->user(), 'added', $member->name);

        return new MemberResource($member);
    }

    public function update(Request $request, User $member): MemberResource
    {
        Gate::authorize('update', $member);
        $member->fill($this->validated($request, $member));

        if ($request->has('isAdmin')) {
            $request->validate(['isAdmin' => ['boolean']]);
            Gate::authorize('manage-admins');
            $makeAdmin = $request->boolean('isAdmin');
            abort_if(! $makeAdmin && $this->isLastAdmin($member), 422, 'The team needs at least one admin.');
            $member->is_admin = $makeAdmin;
        }
        $member->save();

        return new MemberResource($member);
    }

    public function destroy(Request $request, User $member): JsonResponse
    {
        Gate::authorize('delete', $member);
        abort_if($member->is($request->user()), 422, "You can't remove yourself.");
        abort_if($this->isLastAdmin($member), 422, 'The team needs at least one admin.');

        DB::transaction(function () use ($request, $member) {
            // Sign them out everywhere: API tokens and browser sessions.
            $member->tokens()->delete();
            DB::table('sessions')->where('user_id', $member->id)->delete();
            $member->delete(); // project membership, assignments and activity are handled by foreign keys
            Activity::record($request->user(), 'removed', $member->name);
        });

        return response()->json(null, 204);
    }

    private function isLastAdmin(User $member): bool
    {
        return $member->is_admin && User::where('is_admin', true)->count() === 1;
    }

    private function validated(Request $request, ?User $member = null): array
    {
        $required = $member ? 'sometimes' : 'required';
        $data = $request->validate([
            'name' => [$required, 'string', 'min:2', 'max:80'],
            'email' => [$required, 'email', 'max:255', Rule::unique('users', 'email')->ignore($member?->id)],
            'role' => [$required, 'string', 'min:2', 'max:80'],
            'color' => [$required, 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
        ]);
        if (isset($data['email'])) {
            $data['email'] = strtolower(trim($data['email']));
        }

        return $data;
    }
}
