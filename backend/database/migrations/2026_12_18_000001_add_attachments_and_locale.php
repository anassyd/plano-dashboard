<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Language for emails sent to this member; follows the language they last used in the app.
        Schema::table('users', function (Blueprint $table) {
            $table->string('locale', 2)->default('en');
        });

        // Files on the "local" disk (storage/app/private/attachments). `path` is a random name chosen by
        // the server, never the uploaded file name, so it can't point outside that folder.
        Schema::create('attachments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('task_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->unsignedBigInteger('size');
            $table->string('mime');
            $table->string('path')->unique();
            $table->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attachments');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('locale');
        });
    }
};
