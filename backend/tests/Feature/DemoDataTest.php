<?php

namespace Tests\Feature;

use App\Models\Activity;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DemoDataTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_seeder_loads_the_demo_workspace(): void
    {
        $this->seed();

        $this->assertSame(7, User::count());
        $this->assertSame(6, Project::count());
        $this->assertSame(38, Task::count());
        $this->assertSame(5, Activity::count());

        $this->postJson('/api/login', ['email' => 'anas@plano.dev', 'password' => 'password'])->assertOk();
    }

    public function test_reset_restores_demo_data_and_keeps_registered_accounts(): void
    {
        $this->seed();
        $registered = User::factory()->admin()->create(['email' => 'real@example.com']);
        $pending = User::factory()->create(['email' => 'pending@example.com', 'password' => null]);
        Project::factory()->create(['name' => 'Extra project']);
        Task::query()->delete();
        Sanctum::actingAs($registered);

        $this->postJson('/api/demo/reset')->assertNoContent();

        $this->assertModelExists($registered);
        $this->assertModelMissing($pending);
        $this->assertSame(6, Project::count());
        $this->assertSame(38, Task::count());
        $this->assertDatabaseMissing('projects', ['name' => 'Extra project']);
    }

    public function test_reset_is_turned_off_in_production(): void
    {
        Sanctum::actingAs(User::factory()->admin()->create());
        $this->app->detectEnvironment(fn () => 'production');

        $this->postJson('/api/demo/reset')->assertForbidden();
    }
}
