<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('activities', function (Blueprint $table) {
            // Events members shouldn't see, e.g. "deleted project X" for a project they were never in.
            $table->boolean('admin_only')->default(false);
        });

        Schema::table('tasks', function (Blueprint $table) {
            // The board and the task list read tasks by project and column, in order.
            $table->index(['project_id', 'status', 'position']);
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->dropIndex(['project_id', 'status', 'position']);
        });

        Schema::table('activities', function (Blueprint $table) {
            $table->dropColumn('admin_only');
        });
    }
};
