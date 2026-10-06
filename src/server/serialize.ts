import type {
  Activity as ActivityRow,
  Attachment as AttachmentRow,
  Comment as CommentRow,
  Label as LabelRow,
  Member as MemberRow,
  Notification as NotificationRow,
  Prisma,
  Project as ProjectRow,
} from "@prisma/client";
import type {
  Access,
  Activity,
  Attachment,
  Comment,
  Label,
  Locale,
  Member,
  Notification,
  NotificationType,
  Priority,
  Project,
  ProjectStatus,
  Recurrence,
  Subtask,
  Task,
  TaskStatus,
} from "@/lib/types";

/** Database rows → the shapes in src/lib/types.ts. Never includes password hashes or storage paths. */
export const toMember = (m: MemberRow): Member => ({
  id: m.id,
  name: m.name,
  email: m.email,
  role: m.role,
  color: m.color,
  access: m.access as Access,
  locale: m.locale as Locale,
});

export const toProject = (p: ProjectRow & { members: { id: string }[] }): Project => ({
  id: p.id,
  name: p.name,
  description: p.description,
  color: p.color,
  status: p.status as ProjectStatus,
  startDate: p.startDate,
  dueDate: p.dueDate,
  memberIds: p.members.map((m) => m.id),
  createdAt: p.createdAt.toISOString(),
});

const parseJson = <T>(json: string, fallback: T): T => {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? (v as T) : fallback;
  } catch {
    return fallback;
  }
};

/** What to load with every task so toTask can fill labels, dependencies and counts. */
export const taskInclude = {
  labels: { select: { id: true } },
  blockedBy: { select: { id: true } },
  _count: { select: { comments: true, attachments: true } },
} satisfies Prisma.TaskInclude;
type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

export const toTask = (t: TaskWithRelations): Task => ({
  id: t.id,
  projectId: t.projectId,
  title: t.title,
  description: t.description,
  status: t.status as TaskStatus,
  priority: t.priority as Priority,
  assigneeId: t.assigneeId,
  dueDate: t.dueDate,
  order: t.order,
  subtasks: parseJson<Subtask[]>(t.subtasks, []),
  labelIds: t.labels.map((l) => l.id),
  blockedByIds: t.blockedBy.map((b) => b.id),
  recurrence: t.recurrence as Recurrence,
  commentCount: t._count.comments,
  attachmentCount: t._count.attachments,
  createdAt: t.createdAt.toISOString(),
  completedAt: t.completedAt?.toISOString() ?? null,
});

export const toActivity = (a: ActivityRow): Activity => ({
  id: a.id,
  memberId: a.memberId ?? "",
  verb: a.verb,
  target: a.target,
  projectId: a.projectId ?? undefined,
  taskId: a.taskId ?? undefined,
  createdAt: a.createdAt.toISOString(),
});

export const toLabel = (l: LabelRow): Label => ({ id: l.id, name: l.name, color: l.color });

export const toComment = (c: CommentRow): Comment => ({
  id: c.id,
  taskId: c.taskId,
  authorId: c.authorId,
  body: c.body,
  mentions: parseJson<string[]>(c.mentions, []),
  createdAt: c.createdAt.toISOString(),
});

export const toAttachment = (a: AttachmentRow): Attachment => ({
  id: a.id,
  taskId: a.taskId,
  uploaderId: a.uploaderId,
  name: a.name,
  size: a.size,
  mime: a.mime,
  createdAt: a.createdAt.toISOString(),
});

export const toNotification = (n: NotificationRow): Notification => ({
  id: n.id,
  type: n.type as NotificationType,
  actorId: n.actorId,
  taskId: n.taskId,
  projectId: n.projectId,
  text: n.text,
  read: n.read,
  createdAt: n.createdAt.toISOString(),
});
