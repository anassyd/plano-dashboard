// Client for the Laravel backend in ../backend. Requests go to /api on this site and Next.js forwards them
// (see next.config.mjs). Sign-in is a Laravel session in an httpOnly cookie, so there is no token in JavaScript.
import type { Activity, Attachment, Member, Project, Task, TaskStatus } from "@/lib/types";
import { currentLang, t } from "@/lib/i18n";

const BASE = "/api";

export type ProjectInput = Omit<Project, "id" | "createdAt">;
export type TaskInput = Omit<Task, "id" | "createdAt" | "completedAt" | "order" | "attachmentCount">;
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
        // A FormData body (file upload) sets its own multipart Content-Type.
        ...(body !== undefined && !(body instanceof FormData) && { "Content-Type": "application/json" }),
        ...(xsrf && { "X-XSRF-TOKEN": xsrf }),
      },
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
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
    // PHP refused the upload before Laravel saw it (bigger than post_max_size).
    if (res.status === 413) throw new ApiError(t("att.tooBigServer"), 413);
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

  /** Emails a reset link if the email has an account; the answer is the same either way. */
  forgotPassword: (email: string) => post<{ message: string }>("/forgot-password", { email }),
  resetPassword: (input: { token: string; email: string; password: string }) => post<{ message: string }>("/reset-password", input),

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

  /* ---------- attachments ---------- */
  attachments: (taskId: string) => get<Attachment[]>(`/tasks/${taskId}/attachments`),
  uploadAttachment: (taskId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return post<Attachment>(`/tasks/${taskId}/attachments`, form);
  },
  deleteAttachment: (id: string) => del(`/attachments/${id}`),
  /** Same-origin link: the session cookie goes along, and the server sends it as a download. */
  attachmentUrl: (id: string) => `${BASE}/attachments/${id}`,

  /* ---------- team ---------- */
  createMember: (input: MemberInput) => post<Member>("/members", input),
  updateMember: (id: string, input: Partial<MemberInput>) => patch<Member>(`/members/${id}`, input),
  removeMember: (id: string) => del(`/members/${id}`),

  resetDemo: () => post<void>("/demo/reset"),
};
