<?php

namespace App\Http\Controllers;

use App\Http\Resources\ActivityResource;
use App\Models\Activity;
use Database\Seeders\DemoData;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class ActivityController extends Controller
{
    /** The latest events the user may see (see Activity::scopeVisibleTo). */
    public function index(Request $request): AnonymousResourceCollection
    {
        return ActivityResource::collection(
            Activity::visibleTo($request->user())->orderByDesc('created_at')->orderByDesc('id')->limit(60)->get()
        );
    }

    /** Settings → "Restore demo data". Admins only, and disabled when APP_ENV=production. */
    public function resetDemo(): JsonResponse
    {
        Gate::authorize('reset-demo');
        abort_if(app()->isProduction(), 403, 'Restoring demo data is turned off on this server.');
        DemoData::load();

        return response()->json(null, 204);
    }
}
