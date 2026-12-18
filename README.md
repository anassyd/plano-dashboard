# Plano — project management dashboard

Laravel 13 API (Sanctum, SQLite) · Next.js 15 · React 19 · TypeScript · Tailwind CSS · shadcn/ui-style components · TanStack Query · Zustand · React Hook Form · Zod
· Framer Motion · dnd-kit · Recharts · date-fns

## Run it

```
plano/
├── backend/    Laravel API (PHP)
└── frontend/   Next.js app
```

You need **Node.js** and **PHP 8.3+ with Composer** (for the Laravel backend).

```bash
# 1. Backend (first time)
cd backend
composer install
cp .env.example .env          # skip if .env already exists
php artisan key:generate
php artisan migrate --seed    # creates database/database.sqlite with demo data
php artisan serve             # http://localhost:8000

# 2. Frontend (another terminal)
cd frontend
npm install
cp .env.example .env.local    # BACKEND_URL=http://localhost:8000
npm run dev                   # http://localhost:3000
```

Sign in with the demo account **anas@plano.dev / password** (every demo member uses `password`), or create an account.

## Features

- **Overview** — greeting with your open tasks, animated KPI cards (active projects, done this week, overdue,
  on-time rate), weekly throughput chart (created vs completed, 8 weeks), status donut, project progress,
  activity feed and everything due in the next 7 days.
- **Projects** — cards with progress, status tabs with counts, search, create / edit / delete with a validated form
  (dates, colour, members).
- **Kanban board** per project — drag and drop between To do / In progress / In review / Done (mouse, touch and
  keyboard: Space to pick up, arrows to move, Space to drop). Filter by text, assignee and priority.
- **Task details** slide-over — edit, subtasks checklist with progress, mark done, delete. Deep link with `?task=id`.
- **Attachments** on tasks — drop or choose files (up to 10 MB each, 20 per task), download, remove. Cards show a
  paperclip count. Only members of the project can see or change them.
- **All tasks** table — sort any column, filter by status / priority / project, "Assigned to me", pagination,
  multi-select with bulk "Mark done", CSV export.
- **Calendar** — month view (weeks start on Saturday) with task due dates and project deadlines, animated month
  switching and a day panel.
- **Team** — members with open / done / late counts, workload bar and their projects; add or remove members.
- **Sign in / create account** with email and password; sign out from the top bar.
- **Forgot password** — emails a one-time link (valid for an hour) to choose a new password; using it signs the
  account out everywhere.
- **Emails** — the reset link, and "you were assigned a task" when someone else assigns you one. Each member gets
  them in the language they use in the app (English or Arabic, right-to-left).
- **Settings** — edit your profile and avatar colour, light / dark theme, restore demo data.
- **Command palette** (`Ctrl K` / `⌘K`) to jump to pages, projects, tasks and people or run actions.
- **`N`** anywhere creates a task. Notifications bell lists tasks due within a day or overdue.
- **English and Arabic** — switch from the top bar, Settings, the login page or the command palette. Arabic turns the
  whole layout right-to-left, uses an Arabic font, Arabic month and day names and proper plurals, and the API answers
  with Arabic error messages. The choice is saved in the browser; the first visit follows the browser language.
- Dark mode without flash, collapsible sidebar, mobile drawer, loading skeletons, empty states, toasts.

## How it works

| Layer | File |
| --- | --- |
| Laravel API (Sanctum, SQLite via Eloquent) | `backend/routes/api.php`, `backend/app/Http/Controllers` |
| Permissions | `backend/app/Policies`, `backend/app/Providers/AppServiceProvider.php` |
| JSON shape (camelCase, matches `frontend/src/lib/types.ts`) | `backend/app/Http/Resources` |
| Tables | `backend/database/migrations` |
| Demo data, dates relative to today | `backend/database/seeders/DemoData.php` |
| Proxy from the Next.js app to the API | `frontend/next.config.mjs` |
| HTTP client (session cookie + CSRF) | `frontend/src/lib/api.ts` |
| TanStack Query hooks (optimistic updates for tasks and drag & drop) | `frontend/src/lib/queries.ts` |

### Sign-in and security

- The browser only talks to the Next.js app. Next.js forwards `/api/*` and `/sanctum/*` to Laravel (`BACKEND_URL`),
  so to the browser it is one site.
- Signing in creates a Laravel session. Its cookie is `httpOnly` (page scripts can't read it), so an XSS bug can't
  steal it, and changes are protected by Laravel's CSRF token. Sessions last `SESSION_LIFETIME` minutes (a week).
- Other API clients (curl, a mobile app) that call Laravel directly get a bearer token instead. Tokens expire after
  `SANCTUM_EXPIRATION` minutes (a week); `php artisan schedule:work` (or cron) deletes expired ones daily.
- Login and register are limited to 10 attempts a minute. Removing a member signs them out everywhere.

### Permissions

| | Admin | Member |
| --- | --- | --- |
| See projects, their tasks and activity | all | only projects they belong to |
| Create projects | yes | yes (always added to it) |
| Edit a project and its tasks | yes | in their projects |
| Delete projects | yes | no |
| Add, remove, promote team members | yes | no |
| Edit a profile | anyone's | their own |
| Restore demo data | yes | no |

- The first account on an empty database becomes admin; in the demo data that is Anas. The team always keeps at
  least one admin.
- A task can only be assigned to a member of its project. Taking someone off a project unassigns their tasks there.
- A member added from the Team page has no password; they get an account by registering with the same email.
- Deleting a project deletes its activity, and the "deleted project" entry is shown to admins only.

### API

All routes are under `/api`. Except `register`, `login` and the password reset, they need the session cookie or
`Authorization: Bearer <token>`.

| Method | Path | |
| --- | --- | --- |
| POST | `/register`, `/login` | `{ user }` with a session, or `{ token, user }` for API clients |
| POST | `/logout` · GET `/me` | |
| GET POST | `/members` · PATCH DELETE `/members/{id}` | `isAdmin` can only be changed by admins |
| GET POST | `/projects` · GET PATCH DELETE `/projects/{id}` | |
| GET POST | `/tasks` · PATCH DELETE `/tasks/{id}` | |
| POST | `/tasks/{id}/move` `{ status, index }` | Kanban drag and drop |
| POST | `/tasks/bulk` `{ ids, patch }` | |
| GET POST | `/tasks/{id}/attachments` | upload: multipart, field `file` |
| GET DELETE | `/attachments/{id}` | GET downloads the file |
| POST | `/forgot-password` `{ email }` · `/reset-password` `{ token, email, password }` | public, 5 a minute |
| GET | `/activity` · POST `/demo/reset` | |

The API returns all of a user's projects and tasks in one request, which the dashboard, calendar and charts need.
That is fine for a team's workload (hundreds of tasks). Thousands would call for paginated endpoints and
server-side stats.

## Tests

```bash
cd backend && php artisan test        # API: feature tests on an in-memory database
cd frontend && npm run test:e2e       # browser: Playwright against the real API and app
```

- **Backend** (`backend/tests/Feature`): sign-up and login, sessions and tokens, permissions, assignees, projects,
  tasks (Kanban moves, bulk updates), team members, activity, the demo data, Arabic error messages, attachments,
  password reset and the task-assigned email.
- **End-to-end** (`frontend/e2e`): sign-in, httpOnly session, sign-out, registration, switching to Arabic (RTL), what admins and members see,
  creating a task in the UI and reading it back, attaching and downloading a file, and resetting a password
  with the link from the email. They start their own servers on ports 8100 and 3100 with their own
  database (`backend/database/e2e.sqlite`), so they don't touch your data or your running servers. First time:
  `npx playwright install chromium`.
- **CI** (`.github/workflows/ci.yml`) runs all of it, plus lint, type check and build, on every push and pull request.

## Deploy

**Backend** (any PHP 8.3+ host, e.g. Laravel Cloud, Forge, Railway):

```bash
composer install --no-dev --optimize-autoloader
php artisan key:generate          # once
php artisan migrate --force
php artisan config:cache && php artisan route:cache
```

Set in `.env`: `APP_ENV=production`, `APP_DEBUG=false` (otherwise errors show file paths and code),
`APP_URL`, `SESSION_SECURE_COOKIE=true`, `SANCTUM_STATEFUL_DOMAINS=<your app's host>`, and a real database
(`DB_CONNECTION=pgsql` or `mysql` with its credentials). Run `php artisan schedule:run` every minute (cron).

Email: set `FRONTEND_URL` (the app's address, used in email links) and an SMTP server: `MAIL_MAILER=smtp`,
`MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`. In development `MAIL_MAILER=log`
writes every email to `backend/storage/logs/mail.log` instead, reset links included.

Uploads: files are kept in `backend/storage/app/private/attachments`; on several servers, switch the `local` disk
to S3 (`config/filesystems.php`). PHP caps uploads too, at only 2 MB by default: set `upload_max_filesize = 12M`
and `post_max_size = 14M` in php.ini (run `php --ini` to find it; in Herd, its PHP settings). Until then,
files above PHP's limit get a clear "too big" error.
"Restore demo data" is turned off when `APP_ENV=production`.

**Frontend** (e.g. Vercel): set `BACKEND_URL` to the backend's URL, then `npm run build && npm start`.

## Customise

- Colours: CSS variables in `frontend/src/app/globals.css` (light and `.dark`)
- Week start day: `weekStartsOn: 6` (Saturday) in the overview and calendar
- Workload capacity: `CAPACITY` in `frontend/src/app/team/page.tsx`
- UI text: `frontend/src/lib/i18n.ts` (add a key to `en`, and TypeScript asks for it in `ar`). Server messages:
  `backend/lang/ar.json` and `backend/lang/ar/validation.php`. The app sends `Accept-Language`, and
  `backend/app/Http/Middleware/SetLocale.php` picks the language.
