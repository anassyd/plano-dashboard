// Browser client for the Plano API (src/app/api). The hooks in queries.ts call these functions.
// Errors come back as i18n keys and are translated here, in the user's language.
import type { Access, Activity, Attachment, Comment, Label, Member, Notification, Project, Task, TaskStatus } from "@/lib/types";
import { getLocale, t, type Key } from "@/lib/i18n";

export type ProjectInput = Omit<Project, "id" | "createdAt">;
export type TaskInput = Omit<Task, "id" | "createdAt" | "completedAt" | "order" | "commentCount" | "attachmentCount">;
export type MemberInput = Omit<Member, "id">;
export type DemoInfo = { enabled: boolean; password: string | null; accounts: Pick<Member, "id" | "name" | "email" | "color" | "access">[] };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Fired when the session ended (expired, password changed elsewhere); the app shell shows sign-in again. */
export const UNAUTHORIZED_EVENT = "plano:unauthorized";

async function request<T>(method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      // x-plano: the server rejects changes without it, so other sites can't post to the API (CSRF).
      // FormData (file uploads) sets its own multipart Content-Type.
      headers: method === "GET" ? undefined : body instanceof FormData ? { "x-plano": "1" } : { "Content-Type": "application/json", "x-plano": "1" },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, t("err.offline"));
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith("/auth/")) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    const key = (data?.error ?? "err.generic") as Key;
    throw new ApiError(res.status, t(key, data?.vars));
  }
  return data as T;
}

export const api = {
  /* ---------- session ---------- */
  me: () => request<Member | null>("GET", "/auth/me"),
  demo: () => request<DemoInfo>("GET", "/auth/demo"),
  signIn: (body: { email: string; password: string }) => request<Member>("POST", "/auth/login", body),
  signOut: () => request<void>("POST", "/auth/logout"),
  forgotPassword: (email: string) => request<void>("POST", "/auth/forgot", { email, locale: getLocale() }),
  resetForgottenPassword: (body: { token: string; password: string }) => request<void>("POST", "/auth/reset", body),
  changePassword: (body: { current: string; next: string }) => request<void>("POST", "/auth/password", body),

  /* ---------- reads ---------- */
  members: () => request<Member[]>("GET", "/members"),
  projects: () => request<Project[]>("GET", "/projects"),
  project: (id: string) => request<Project>("GET", `/projects/${id}`),
  tasks: () => request<Task[]>("GET", "/tasks"),
  activity: () => request<Activity[]>("GET", "/activity"),

  /* ---------- projects ---------- */
  createProject: (input: ProjectInput) => request<Project>("POST", "/projects", input),
  updateProject: (id: string, input: ProjectInput) => request<Project>("PUT", `/projects/${id}`, input),
  deleteProject: (id: string) => request<void>("DELETE", `/projects/${id}`),

  /* ---------- tasks ---------- */
  createTask: (input: TaskInput) => request<Task>("POST", "/tasks", input),
  updateTask: (id: string, patch: Partial<TaskInput>) => request<Task>("PATCH", `/tasks/${id}`, patch),
  /** Moves a task to a column, just before `beforeId` (or to the end when null). */
  moveTask: (id: string, status: TaskStatus, beforeId: string | null) => request<void>("POST", `/tasks/${id}/move`, { status, beforeId }),
  deleteTask: (id: string) => request<void>("DELETE", `/tasks/${id}`),
  bulkUpdateTasks: (ids: string[], patch: { status: TaskStatus }) => request<void>("POST", "/tasks/bulk", { ids, patch }),

  /* ---------- team ---------- */
  createMember: (input: MemberInput & { password: string }) => request<Member>("POST", "/members", input),
  updateMember: (id: string, patch: Partial<MemberInput> & { access?: Access }) => request<Member>("PATCH", `/members/${id}`, patch),
  removeMember: (id: string) => request<void>("DELETE", `/members/${id}`),
  /** Admin sets a new password for a member. */
  resetPassword: (id: string, password: string) => request<void>("POST", `/members/${id}/password`, { password }),

  resetDemo: () => request<void>("POST", "/demo/reset"),

  /* ---------- labels ---------- */
  labels: () => request<Label[]>("GET", "/labels"),
  createLabel: (body: { name: string; color: string }) => request<Label>("POST", "/labels", body),
  deleteLabel: (id: string) => request<void>("DELETE", `/labels/${id}`),

  /* ---------- comments, files, history ---------- */
  comments: (taskId: string) => request<Comment[]>("GET", `/tasks/${taskId}/comments`),
  addComment: (taskId: string, body: { body: string; mentions: string[] }) => request<Comment>("POST", `/tasks/${taskId}/comments`, body),
  deleteComment: (id: string) => request<void>("DELETE", `/comments/${id}`),
  attachments: (taskId: string) => request<Attachment[]>("GET", `/tasks/${taskId}/attachments`),
  uploadAttachment: (taskId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return request<Attachment>("POST", `/tasks/${taskId}/attachments`, form);
  },
  /** Download link (the session cookie authorises it). */
  attachmentUrl: (id: string) => `/api/attachments/${id}`,
  deleteAttachment: (id: string) => request<void>("DELETE", `/attachments/${id}`),
  taskActivity: (taskId: string) => request<Activity[]>("GET", `/tasks/${taskId}/activity`),

  /* ---------- notifications ---------- */
  notifications: () => request<{ items: Notification[]; unread: number }>("GET", "/notifications"),
  markNotificationsRead: (ids?: string[]) => request<void>("POST", "/notifications/read", { ids }),
};
