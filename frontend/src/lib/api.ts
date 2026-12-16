// Client for the Laravel backend in ../backend. Requests go to /api on this site and Next.js forwards them
// (see next.config.mjs). Sign-in is a Laravel session in an httpOnly cookie, so there is no token in JavaScript.
import type { Activity, Member, Project, Task, TaskStatus } from "@/lib/types";
import { currentLang, t } from "@/lib/i18n";

const BASE = "/api";

export type ProjectInput = Omit<Project, "id" | "createdAt">;
export type TaskInput = Omit<Task, "id" | "createdAt" | "completedAt" | "order">;
export type MemberInput = Omit<Member, "id" | "isAdmin"> & { isAdmin?: boolean };
export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; role: string; password: string };
export type AuthResult = { user: Member };

/** Fired when the session has ended (signed out elsewhere, expired, or removed from the team). */
export const UNAUTHORIZED_EVENT = "plano:unauthorized";

export class ApiError extends Error {
  constructor(message: string, public status: number, public errors: Record<string, string[]> = {}) {
    super(message);
  }
}

/** Laravel's CSRF token, which it keeps in the readable XSRF-TOKEN cookie. */
function csrfToken() {
  const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureCsrfCookie(force = false) {
  if (force || !csrfToken()) await fetch("/sanctum/csrf-cookie", { credentials: "same-origin" });
}

async function request<T>(method: string, path: string, body?: unknown, retried = false): Promise<T> {
  const changesData = method !== "GET";
  let res: Response;
  try {
    if (changesData) await ensureCsrfCookie();
    const xsrf = changesData ? csrfToken() : null;
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: "same-origin",
      headers: {
        Accept: "application/json",
        // Laravel answers with error messages in this language (see backend SetLocale).
        "Accept-Language": currentLang(),
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(xsrf && { "X-XSRF-TOKEN": xsrf }),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(t("err.network"), 0);
  }

  // 419: the CSRF token expired with the session. Get a fresh one and try once more.
  if (res.status === 419 && !retried) {
    await ensureCsrfCookie(true);
    return request<T>(method, path, body, true);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (data === null && res.status >= 500) throw new ApiError(t("err.network"), res.status);
    if (res.status === 401 && path !== "/me") window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(data?.message ?? t("err.request", { status: res.status }), res.status, data?.errors);
  }
  return data as T;
}

const get = <T>(path: string) => request<T>("GET", path);
const post = <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {});
const patch = <T>(path: string, body: unknown) => request<T>("PATCH", path, body);
const del = (path: string) => request<void>("DELETE", path);

export const api = {
  /* ---------- auth ---------- */
  login: (input: LoginInput) => post<AuthResult>("/login", input),
  register: (input: RegisterInput) => post<AuthResult>("/register", input),
  logout: () => post<void>("/logout"),
  /** The signed-in member, or null when nobody is signed in. */
  me: () => get<Member>("/me").catch((e) => {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }),

  /* ---------- reads ---------- */
  members: () => get<Member[]>("/members"),
  projects: () => get<Project[]>("/projects"),
  project: (id: string) => get<Project>(`/projects/${id}`).catch((e) => {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }),
  tasks: () => get<Task[]>("/tasks"),
  activity: () => get<Activity[]>("/activity"),

  /* ---------- projects ---------- */
  createProject: (input: ProjectInput) => post<Project>("/projects", input),
  updateProject: (id: string, input: Partial<ProjectInput>) => patch<Project>(`/projects/${id}`, input),
  deleteProject: (id: string) => del(`/projects/${id}`),

  /* ---------- tasks ---------- */
  createTask: (input: TaskInput) => post<Task>("/tasks", input),
  updateTask: (id: string, input: Partial<TaskInput>) => patch<Task>(`/tasks/${id}`, input),
  /** Moves a task to a column and position (used by the Kanban board). */
  moveTask: (id: string, status: TaskStatus, index: number) => post<void>(`/tasks/${id}/move`, { status, index }),
  deleteTask: (id: string) => del(`/tasks/${id}`),
  bulkUpdateTasks: (ids: string[], input: Partial<TaskInput>) => post<void>("/tasks/bulk", { ids, patch: input }),

  /* ---------- team ---------- */
  createMember: (input: MemberInput) => post<Member>("/members", input),
  updateMember: (id: string, input: Partial<MemberInput>) => patch<Member>(`/members/${id}`, input),
  removeMember: (id: string) => del(`/members/${id}`),

  resetDemo: () => post<void>("/demo/reset"),
};
