import { t } from "@/lib/i18n";

export type TaskStatus = "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high" | "urgent";
export type ProjectStatus = "planning" | "active" | "on_hold" | "completed";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: string;
  color: string; // avatar background, hex
  isAdmin: boolean; // admins manage the team and every project; members only their own projects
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
  attachmentCount: number;
  createdAt: string;
  completedAt: string | null;
};

/** A file on a task. Download it from /api/attachments/{id}. */
export type Attachment = {
  id: string;
  taskId: string;
  uploaderId: string | null;
  name: string;
  size: number; // bytes
  mime: string;
  createdAt: string;
};

export type Activity = {
  id: string;
  memberId: string;
  verb: string;   // "completed", "created", "moved … to Review"
  target: string; // task or project name
  projectId?: string;
  createdAt: string;
};

// Labels are getters: they read the current language each time.
export const STATUSES: { value: TaskStatus; readonly label: string; color: string }[] = [
  { value: "todo", get label() { return t("status.todo"); }, color: "hsl(var(--status-todo))" },
  { value: "in_progress", get label() { return t("status.in_progress"); }, color: "hsl(var(--status-progress))" },
  { value: "review", get label() { return t("status.review"); }, color: "hsl(var(--status-review))" },
  { value: "done", get label() { return t("status.done"); }, color: "hsl(var(--status-done))" },
];

export const PRIORITIES: { value: Priority; readonly label: string; className: string }[] = [
  { value: "low", get label() { return t("priority.low"); }, className: "bg-secondary text-muted-foreground" },
  { value: "medium", get label() { return t("priority.medium"); }, className: "bg-blue-500/10 text-blue-700 dark:text-blue-300" },
  { value: "high", get label() { return t("priority.high"); }, className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  { value: "urgent", get label() { return t("priority.urgent"); }, className: "bg-red-500/10 text-red-700 dark:text-red-300" },
];

export const PROJECT_STATUSES: { value: ProjectStatus; readonly label: string; className: string }[] = [
  { value: "planning", get label() { return t("pstatus.planning"); }, className: "bg-secondary text-muted-foreground" },
  { value: "active", get label() { return t("pstatus.active"); }, className: "bg-accent text-accent-foreground" },
  { value: "on_hold", get label() { return t("pstatus.on_hold"); }, className: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  { value: "completed", get label() { return t("pstatus.completed"); }, className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
];

export const PROJECT_COLORS = ["#0F766E", "#2563EB", "#C2410C", "#7C3AED", "#BE185D", "#15803D", "#B45309", "#0369A1"];
