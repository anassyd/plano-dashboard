<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

/** A file attached to a task. The bytes live on the "local" disk under attachments/. */
class Attachment extends Model
{
    public const UPDATED_AT = null;

    public const DIR = 'attachments';

    public const MAX_KB = 10 * 1024; // 10 MB

    public const MAX_PER_TASK = 20;

    protected $guarded = ['id'];

    public function task(): BelongsTo
    {
        return $this->belongsTo(Task::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Deletes the files of the matching attachments. Call it before deleting tasks or projects: the database
     * removes the rows by cascade, which skips model events, so the files would otherwise stay on disk.
     */
    public static function deleteFilesOf(Builder $attachments): void
    {
        $paths = $attachments->pluck('path')->all();
        if ($paths) {
            Storage::disk('local')->delete($paths);
        }
    }

    /**
     * The largest upload this server accepts, in KB: our own limit, or PHP's upload_max_filesize /
     * post_max_size if those are lower (PHP's defaults are only 2 MB and 8 MB).
     */
    public static function maxKb(): int
    {
        $toKb = function (string $value): int {
            $value = trim($value);
            $n = (int) $value;

            return match (strtolower(substr($value, -1))) {
                'g' => $n * 1024 * 1024,
                'm' => $n * 1024,
                'k' => $n,
                default => intdiv($n, 1024),
            };
        };
        $limits = array_filter([
            self::MAX_KB,
            $toKb((string) ini_get('upload_max_filesize')),
            $toKb((string) ini_get('post_max_size')),
        ], fn ($kb) => $kb > 0);

        return min($limits);
    }
}
