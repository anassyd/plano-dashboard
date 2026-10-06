import { t } from "@/lib/i18n";

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high" | "urgent";
export type ProjectStatus = "planning" | "active" | "on_hold" | "completed";
export type Access = "admin" | "employee";
export type Recurrence = "none" | "daily" | "weekly" | "monthly";
export type Locale = "en" | "ar";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  color: string; // avatar background, hex
  access: Access; // admins manage everything; employees see their projects and change only their own tasks
  locale?: Locale; // language for emails
};

export type Project = {
  id: string;
  name: string;
  description: string;
  color: string; // hex
  status: ProjectStatus;
  startDate: string; // yyyy-MM-dd
  dueDate: string;   // yyyy-MM-dd
  memberIds: string[];
  createdAt: string;
};

export type Subtask = { id: string; title: string; done: boolean };

export type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeId: string | null;
  dueDate: string | null; // yyyy-MM-dd
  order: number;
  subtasks: Subtask[];
  labelIds: string[];
  blockedByIds: string[]; // tasks that must be done first (same project)
  recurrence: Recurrence;
  commentCount: number;
  attachmentCount: number;
  createdAt: string;
  completedAt: string | null;
};

export type Label = { id: string; name: string; color: string };

export type Comment = {
  id: string;
  taskId: string;
  authorId: string | null;
  body: string;
  mentions: string[]; // member ids
  createdAt: string;
};

export type Attachment = {
  id: string;
  taskId: string;
  uploaderId: string | null;
  name: string;
  size: number;
  mime: string;
  createdAt: string;
};

export type NotificationType = "assigned" | "mentioned" | "commented";
export type Notification = {
  id: string;
  type: NotificationType;
  actorId: string | null;
  taskId: string | null;
  projectId: string | null;
  text: string;
  read: boolean;
  createdAt: string;
};

export type Activity = {
  id: string;
  memberId: string;
  verb: string;   // "completed", "created", "moved … to Review"
  target: string; // task or project name
  projectId?: string;
  taskId?: string;
  createdAt: string;
};

// Labels are getters so they always read in the current language (see src/lib/i18n).
export const STATUSES: { value: TaskStatus; readonly label: string; color: string }[] = (
  [
    { value: "todo", color: "hsl(var(--status-todo))" },
    { value: "in_progress", color: "hsl(var(--status-progress))" },
    { value: "review", color: "hsl(var(--status-review))" },
    { value: "done", color: "hsl(var(--status-done))" },
  ] as const
).map((s) => ({ ...s, get label() { return t(`status.${s.value}`); } }));

export const PRIORITIES: { value: Priority; readonly label: string; className: string }[] = (
  [
    { value: "low", className: "bg-secondary text-muted-foreground" },
    { value: "medium", className: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
    { value: "high", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
    { value: "urgent", className: "bg-red-500/10 text-red-700 dark:text-red-300" },
  ] as const
).map((p) => ({ ...p, get label() { return t(`priority.${p.value}`); } }));

export const PROJECT_STATUSES: { value: ProjectStatus; readonly label: string; className: string }[] = (
  [
    { value: "planning", className: "bg-secondary text-muted-foreground" },
    { value: "active", className: "bg-accent text-accent-foreground" },
    { value: "on_hold", className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
    { value: "completed", className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  ] as const
).map((p) => ({ ...p, get label() { return t(`projectStatus.${p.value}`); } }));

export const ACCESS_LEVELS: { value: Access; readonly label: string; readonly description: string }[] = (["employee", "admin"] as const).map((value) => ({
  value,
  get label() { return t(`access.${value}`); },
  get description() { return t(`access.${value}.description`); },
}));

export const RECURRENCES: { value: Recurrence; readonly label: string }[] = (["none", "daily", "weekly", "monthly"] as const).map((value) => ({
  value,
  get label() { return t(`recurrence.${value}`); },
}));

export const PROJECT_COLORS = ["#0F766E", "#2563EB", "#C2410C", "#7C3AED", "#BE185D", "#15803D", "#B45309", "#0369A1"];

