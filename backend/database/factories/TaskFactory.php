<?php

namespace Database\Factories;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Task>
 */
class TaskFactory extends Factory
{
    public function definition(): array
    {
        return [
            'project_id' => Project::factory(),
            'title' => fake()->sentence(3),
            'description' => '',
            'status' => 'todo',
            'priority' => 'medium',
            'assignee_id' => null,
            'due_date' => null,
            'position' => 0,
            'subtasks' => [],
        ];
    }
}
