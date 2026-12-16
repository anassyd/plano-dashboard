<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with the Plano demo team, projects and tasks.
     */
    public function run(): void
    {
        DemoData::load();
    }
}
