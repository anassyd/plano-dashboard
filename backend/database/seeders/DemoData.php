<?php

namespace Database\Seeders;

use App\Models\Activity;
use App\Models\Attachment;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Sample team, projects and tasks with dates relative to today (ported from the old frontend/src/lib/seed.ts).
 * Used by `php artisan db:seed` and by Settings → "Restore demo data".
 * Every demo member can sign in with the password "password". Anas (anas@plano.dev) is the admin.
 */
class DemoData
{
    public const PASSWORD = 'password';

    /** Demo member who is a workspace admin; the others are regular members. */
    private const ADMIN = 'm1';

    private const MEMBERS = [
        'm1' => ['Anas Elsayed', 'anas@plano.dev', 'Frontend Lead', '#0F766E'],
        'm2' => ['Mona Adel', 'mona@plano.dev', 'Product Designer', '#BE185D'],
        'm3' => ['Omar Khaled', 'omar@plano.dev', 'Backend Engineer', '#2563EB'],
        'm4' => ['Sara Mahmoud', 'sara@plano.dev', 'QA Engineer', '#7C3AED'],
        'm5' => ['Youssef Ali', 'youssef@plano.dev', 'Frontend Engineer', '#C2410C'],
        'm6' => ['Nour Hassan', 'nour@plano.dev', 'Project Manager', '#15803D'],
        'm7' => ['Karim Fathy', 'karim@plano.dev', 'DevOps Engineer', '#0369A1'],
    ];

    // key => [name, description, color, status, start offset, due offset, members, created days ago]
    private const PROJECTS = [
        'p1' => ['Souq storefront v2', 'Redesign the storefront with faster search, a new checkout and wishlist sync.', '#0F766E', 'active', -40, 12, ['m1', 'm2', 'm3', 'm5'], 40],
        'p2' => ['Mobile banking app', 'Customer app for transfers, cards and bill payments on iOS and Android.', '#2563EB', 'active', -60, 25, ['m2', 'm3', 'm4', 'm6'], 60],
        'p3' => ['Internal HR portal', 'Leave requests, payslips and onboarding checklists for employees.', '#7C3AED', 'active', -20, 40, ['m1', 'm4', 'm6', 'm7'], 20],
        'p4' => ['Marketing site refresh', 'New landing pages, blog and pricing page with A/B testing.', '#C2410C', 'planning', 5, 55, ['m2', 'm5'], 6],
        'p5' => ['Analytics data pipeline', 'Move event tracking to a warehouse and build weekly KPI reports.', '#B45309', 'on_hold', -35, -3, ['m3', 'm7'], 35],
        'p6' => ['Design system', 'Shared components, tokens and docs used by every product team.', '#BE185D', 'completed', -90, -15, ['m1', 'm2', 'm5'], 90],
    ];

    // [project, title, status, priority, assignee, due offset, done days ago]
    private const TASKS = [
        ['p1', 'Search suggestions dropdown', 'in_progress', 'high', 'm1', 2],
        ['p1', 'Checkout address form validation', 'review', 'high', 'm5', 1],
        ['p1', 'Wishlist sync across devices', 'todo', 'medium', 'm3', 8],
        ['p1', 'Product page image zoom', 'done', 'low', 'm5', null, 3],
        ['p1', 'Cart drawer animations', 'done', 'medium', 'm1', null, 6],
        ['p1', 'Empty states for search', 'todo', 'low', 'm2', 10],
        ['p1', 'Payment error handling', 'in_progress', 'urgent', 'm3', 0],
        ['p1', 'Accessibility audit fixes', 'todo', 'high', 'm1', -2],
        ['p1', 'Category landing pages', 'done', 'medium', 'm2', null, 12],
        ['p1', 'Performance budget in CI', 'review', 'medium', 'm5', 4],
        ['p2', 'Biometric login', 'done', 'high', 'm3', null, 9],
        ['p2', 'Card freeze and unfreeze', 'in_progress', 'high', 'm3', 5],
        ['p2', 'Transfer receipt screen', 'review', 'medium', 'm2', 3],
        ['p2', 'Bill payment providers list', 'todo', 'medium', 'm6', 14],
        ['p2', 'Push notification settings', 'todo', 'low', 'm2', 18],
        ['p2', 'Regression test plan', 'in_progress', 'medium', 'm4', 6],
        ['p2', 'Onboarding KYC flow', 'done', 'urgent', 'm3', null, 20],
        ['p2', 'Dark mode for app', 'done', 'low', 'm2', null, 16],
        ['p2', 'Fix crash on Android 12', 'todo', 'urgent', 'm4', -1],
        ['p3', 'Leave request form', 'in_progress', 'high', 'm1', 7],
        ['p3', 'Manager approval inbox', 'todo', 'high', 'm6', 12],
        ['p3', 'Payslip PDF download', 'todo', 'medium', 'm7', 20],
        ['p3', 'SSO with company accounts', 'review', 'urgent', 'm7', 2],
        ['p3', 'Onboarding checklist templates', 'done', 'medium', 'm6', null, 4],
        ['p3', 'Test cases for leave balance', 'todo', 'medium', 'm4', 15],
        ['p3', 'Employee directory search', 'done', 'low', 'm1', null, 2],
        ['p4', 'Write pricing page copy', 'todo', 'medium', 'm2', 16],
        ['p4', 'Landing page wireframes', 'in_progress', 'high', 'm2', 9],
        ['p4', 'Blog CMS integration', 'todo', 'low', 'm5', 30],
        ['p4', 'A/B testing setup', 'todo', 'medium', null, 35],
        ['p5', 'Event schema review', 'done', 'medium', 'm3', null, 25],
        ['p5', 'Warehouse connection', 'in_progress', 'high', 'm7', -4],
        ['p5', 'Weekly KPI report', 'todo', 'medium', 'm3', 10],
        ['p6', 'Button and input tokens', 'done', 'medium', 'm2', null, 45],
        ['p6', 'Component docs site', 'done', 'high', 'm1', null, 33],
        ['p6', 'Icon set migration', 'done', 'low', 'm5', null, 38],
        ['p6', 'Theme switcher', 'done', 'medium', 'm1', null, 28],
        ['p6', 'Release v1.0', 'done', 'urgent', 'm5', null, 15],
    ];

    /**
     * Replaces projects, tasks and activity with the sample data and restores the demo members.
     * Accounts people registered themselves are kept; members added from the Team page without an account are removed.
     */
    public static function load(): void
    {
        // Uploaded files go too (their rows are removed with the tasks).
        Storage::disk('local')->deleteDirectory(Attachment::DIR);

        DB::transaction(function () {
            Activity::query()->delete();
            Task::query()->delete();
            Project::query()->delete(); // memberships cascade

            $emails = array_column(self::MEMBERS, 1);
            User::whereNull('password')->whereNotIn('email', $emails)->delete();

            $m = [];
            foreach (self::MEMBERS as $key => [$name, $email, $role, $color]) {
                $user = User::firstOrNew(['email' => $email]);
                $user->fill(['name' => $name, 'role' => $role, 'color' => $color]);
                $user->password ??= self::PASSWORD;
                if ($key === self::ADMIN) {
                    $user->is_admin = true;
                }
                $user->save();
                $m[$key] = $user->id;
            }

            $day = fn (int $offset) => Carbon::today()->addDays($offset)->format('Y-m-d');
            $ago = fn (int $days, int $hour = 10) => Carbon::today()->subDays($days)->setHour($hour);

            $p = [];
            foreach (self::PROJECTS as $key => [$name, $description, $color, $status, $start, $due, $members, $created]) {
                $project = new Project(compact('name', 'description', 'color', 'status') + [
                    'start_date' => $day($start),
                    'due_date' => $day($due),
                ]);
                $project->created_at = $project->updated_at = $ago($created);
                $project->save();
                $project->members()->sync(array_map(fn ($k) => $m[$k], $members));
                $p[$key] = $project->id;
            }

            foreach (self::TASKS as $i => $row) {
                [$project, $title, $status, $priority, $assignee, $due] = $row;
                $doneAgo = $row[6] ?? null;
                $task = new Task([
                    'project_id' => $p[$project],
                    'title' => $title,
                    'status' => $status,
                    'priority' => $priority,
                    'assignee_id' => $assignee ? $m[$assignee] : null,
                    'due_date' => $due === null ? null : $day($due),
                    'position' => $i,
                    'subtasks' => $i % 3 === 0 ? [
                        ['id' => "s{$i}-1", 'title' => 'Design review', 'done' => true],
                        ['id' => "s{$i}-2", 'title' => 'Implementation', 'done' => in_array($status, ['done', 'review'])],
                        ['id' => "s{$i}-3", 'title' => 'Write tests', 'done' => $status === 'done'],
                    ] : [],
                ]);
                $task->created_at = $task->updated_at = $ago(($doneAgo ?? 0) + 7 + ($i % 5));
                $task->completed_at = $status === 'done' ? $ago($doneAgo ?? 1, 15) : null;
                $task->save();
            }

            $activity = [
                ['m3', 'moved to In review', 'Payment error handling', 'p1', now()->subMinutes(25)],
                ['m1', 'completed', 'Employee directory search', 'p3', $ago(2, 16)],
                ['m6', 'completed', 'Onboarding checklist templates', 'p3', $ago(4, 11)],
                ['m2', 'created', 'Landing page wireframes', 'p4', $ago(5, 9)],
                ['m5', 'completed', 'Product page image zoom', 'p1', $ago(3, 14)],
            ];
            foreach ($activity as [$member, $verb, $target, $project, $at]) {
                Activity::create(['user_id' => $m[$member], 'verb' => $verb, 'target' => $target, 'project_id' => $p[$project], 'created_at' => $at]);
            }
        });
    }
}
