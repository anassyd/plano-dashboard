# Plano — project management dashboard

Next.js 14 · TypeScript · Prisma (SQLite / PostgreSQL) · Tailwind CSS · shadcn/ui-style components · TanStack Query
· Zustand · React Hook Form · Zod · Framer Motion · dnd-kit · Recharts · date-fns

## Run it

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npx prisma migrate dev      # creates prisma/dev.db
npm run dev
```

Open http://localhost:3000. In demo mode (the default) an empty database is filled with sample data on first start.

### Settings (`.env`)

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db` for SQLite. For production use PostgreSQL and change `provider` in `prisma/schema.prisma`. |
| `PLANO_DEMO` | `true`: sample data, demo accounts on the sign-in screen, "Restore demo data". Set `false` for real use. |
| `PLANO_ADMIN_EMAIL` / `PLANO_ADMIN_PASSWORD` / `PLANO_ADMIN_NAME` | With demo off, the first admin created when the database has no members. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Email for "forgot password" and notifications. Without `SMTP_HOST` emails are printed in the server terminal. |
| `PLANO_APP_URL` | Public address used for links in notification emails. |
| `UPLOAD_DIR` | Folder for attachment files (default `uploads`). For several servers or serverless hosting, replace `src/server/storage.ts` with S3 / R2. |

`npm run build` applies pending migrations (`prisma migrate deploy`) before building. `npm run db:studio` opens a
database browser.

## Features

- **Sign in with email and password** — every demo account uses the password `plano123` (or click one in the demo
  list). "Forgot password?" emails a one-time link (1 hour). Change your password in Settings; admins set a password
  when adding a member and can reset it from the Team page.
  - **Admins** (`anas@plano.dev`, `nour@plano.dev`) see everything, create / edit / delete projects, add and remove
    members, change anyone's access level and restore demo data.
  - **Employees** (e.g. `mona@plano.dev`) see the projects they belong to and every task in them, so they can
    comment and mention each other — but they can only change tasks assigned to them and only assign themselves.
  - Sign out from the avatar menu in the top bar. Every permission is checked on the server (`src/server/service.ts`).
- **Overview** — greeting with your open tasks, animated KPI cards (active projects, done this week, overdue,
  on-time rate), weekly throughput chart (created vs completed, 8 weeks), status donut, project progress,
  activity feed and everything due in the next 7 days.
- **Projects** — cards with progress, status tabs with counts, search, create / edit / delete with a validated form
  (dates, colour, members).
- **Kanban board** per project — drag and drop between To do / In progress / In review / Done (mouse, touch and
  keyboard: Space to pick up, arrows to move, Space to drop). Filter by text, assignee and priority.
- **Task details** slide-over — edit, subtasks checklist with progress, mark done, delete. Deep link with `?task=id`.
  - **Comments** with **@mentions** (type `@` for suggestions). Mentioned people and the assignee are notified.
  - **Attachments** up to 10 MB (20 per task), always downloaded — never opened as a page.
  - **Labels** (admins manage them in Settings), shown on cards and filterable on the board and task list.
  - **Dependencies** ("blocked by" tasks in the same project). Loops are refused and a task can't be marked done
    while something it waits for is open; cards show a "Blocked" badge.
  - **Repeating tasks** (daily / weekly / monthly): completing one creates the next with the next due date.
  - **History** of everything that happened to the task.
- **Notifications** — the bell shows assignments, mentions and comments on your tasks (unread count, mark as read,
  refreshed every 30 s) plus anything due soon. Assignments and mentions are also emailed in the member's language.
- **All tasks** table — sort any column, filter by status / priority / project, "Assigned to me", pagination,
  multi-select with bulk "Mark done", CSV export.
- **Calendar** — month view (weeks start on Saturday) with task due dates and project deadlines, animated month
  switching and a day panel.
- **Team** — members with Admin / Employee badges, open / done / late counts, workload bar and their projects;
  admins add members (email + access level), remove them and switch access.
- **Settings** — edit your profile and avatar colour, light / dark theme, restore demo data.
- **English and Arabic** — switch from the top bar, Settings, the sign-in screen or the command palette. Arabic
  turns the whole layout right-to-left, uses the Cairo font and Arabic dates. Strings live in `src/lib/i18n/en.ts`
  and `src/lib/i18n/ar.ts` (TypeScript fails the build if a key is missing in Arabic).
- **Command palette** (`Ctrl K` / `⌘K`) to jump to pages, projects, tasks and people or run actions.
- **`N`** anywhere creates a task. Notifications bell lists tasks due within a day or overdue.
- Dark mode without flash, collapsible sidebar, mobile drawer, loading skeletons, empty states, toasts.

## How data works

| Layer | File |
| --- | --- |
| Database schema and migrations | `prisma/schema.prisma`, `prisma/migrations/` |
| API routes (thin: auth, validation, call the service) | `src/app/api/**/route.ts` |
| Business rules and permissions | `src/server/service.ts` (members, projects, tasks), `src/server/collab.ts` (comments, files, labels, notifications), sign-in / reset in `src/server/account.ts` |
| Notifications and emails | `src/server/notify.ts`, `src/server/mail.ts` |
| Sessions, password hashing, rate limiting, email | `src/server/auth.ts`, `crypto.ts`, `rate-limit.ts`, `mail.ts` |
| Browser API client (errors translated to the user's language) | `src/lib/api.ts` |
| TanStack Query hooks (optimistic updates for tasks and drag & drop) | `src/lib/queries.ts` |
| Sample data, dates relative to today | `src/lib/seed.ts` (used by `src/server/seed.ts`) |

### Security

- Passwords: scrypt with a random salt. Sessions: random token in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in
  production); the database stores only its SHA-256, and sessions are deleted on sign-out, password change/reset
  and member removal.
- Every change needs the `x-plano` header, which other sites can't send (CSRF protection).
- Five failed sign-ins per email and IP pause that pair for 15 minutes; "forgot password" is limited to 10 per hour
  per IP and never reveals whether an email exists. The limiter is in memory — use Redis with several servers.
- Permissions are checked before input is validated, so callers without access learn nothing about an endpoint.

## Customise

- Colours: CSS variables in `src/app/globals.css` (light and `.dark`)
- Week start day: `weekStartsOn: 6` (Saturday) in the overview and calendar
- Workload capacity: `CAPACITY` in `src/app/team/page.tsx`
"# plano-dashboard" 
