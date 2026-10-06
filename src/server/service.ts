import type { Member as MemberRow, Prisma, Task as TaskRow } from "@prisma/client";
import type { z } from "zod";
import { addDays, addMonths, addWeeks, format, parseISO } from "date-fns";
import { en } from "@/lib/i18n/en";
import type { Recurrence, TaskStatus } from "@/lib/types";
import { prisma } from "@/server/db";
import { isAdmin, type Actor } from "@/server/auth";
import { badRequest, forbidden, notFound } from "@/server/errors";
import { hashPassword, verifyPassword } from "@/server/crypto";
import { notify } from "@/server/notify";
import { removeFiles } from "@/server/storage";
import { taskInclude, toActivity, toMember, toProject, toTask } from "@/server/serialize";
import type { memberCreateBody, memberPatchBody, projectBody, TaskBody } from "@/server/schemas";

/*
 * Business rules. Every function takes the signed-in member ("actor") and enforces permissions here,
 * on the server — the UI hiding a button is only a convenience.
 *   Admins: everything.
 *   Employees: see the projects they belong to and every task in them (to collaborate: comments, mentions),
 *              but can only change tasks assigned to them, and only assign tasks to themselves.
 */

type Tx = Prisma.TransactionClient;
const withMembers = { members: { select: { id: true } } } as const;

export function requireAdmin(actor: MemberRow, key: Parameters<typeof forbidden>[0]) {
  if (!isAdmin(actor)) throw forbidden(key);
}

/** Activity is stored in English and translated in the browser. */
async function log(actor: MemberRow, verb: string, target: string, ids: { projectId?: string; taskId?: string } = {}, tx: Tx = prisma) {
  await tx.activity.create({ data: { memberId: actor.id, verb, target, ...ids } });
}
const movedTo = (status: TaskStatus) => (status === "done" ? "completed" : `moved to ${en[`status.${status}`]}`);

export const projectScope = (actor: MemberRow): Prisma.ProjectWhereInput => (isAdmin(actor) ? {} : { members: { some: { id: actor.id } } });
export const taskScope = (actor: MemberRow): Prisma.TaskWhereInput => (isAdmin(actor) ? {} : { project: { members: { some: { id: actor.id } } } });

async function emailTaken(email: string, exceptId?: string) {
  const other = await prisma.member.findUnique({ where: { email: email.toLowerCase() } });
  if (other && other.id !== exceptId) throw badRequest("err.emailTaken", { email });
}

/* ---------------- members ---------------- */

export async function listMembers() {
  return (await prisma.member.findMany({ orderBy: { createdAt: "asc" } })).map(toMember);
}

export async function createMember(actor: Actor, { password, ...input }: z.infer<typeof memberCreateBody>) {
  requireAdmin(actor, "err.addMembers");
  await emailTaken(input.email);
  const member = await prisma.member.create({ data: { ...input, email: input.email.toLowerCase(), passwordHash: await hashPassword(password) } });
  await log(actor, "added", member.name);
  return toMember(member);
}

export async function updateMember(actor: Actor, id: string, patch: z.infer<typeof memberPatchBody>) {
  if (id !== actor.id) requireAdmin(actor, "err.editMembers");
  if (patch.access) {
    requireAdmin(actor, "err.changeAccess");
    if (patch.access !== "admin") {
      const admins = await prisma.member.findMany({ where: { access: "admin" }, select: { id: true } });
      if (admins.length === 1 && admins[0].id === id) throw badRequest("err.lastAdmin");
    }
  }
  if (patch.email) await emailTaken(patch.email, id);
  return toMember(await prisma.member.update({ where: { id }, data: { ...patch, email: patch.email?.toLowerCase() } }));
}

export async function removeMember(actor: Actor, id: string) {
  requireAdmin(actor, "err.removeMembers");
  if (id === actor.id) throw badRequest("err.removeSelf");
  // Projects lose the member and their tasks become unassigned (relations), sessions are deleted (cascade).
  const member = await prisma.member.delete({ where: { id } });
  await log(actor, "removed", member.name);
}

export async function adminSetPassword(actor: Actor, id: string, password: string) {
  requireAdmin(actor, "err.resetPasswords");
  await prisma.member.update({ where: { id }, data: { passwordHash: await hashPassword(password) } });
  await prisma.session.deleteMany({ where: { memberId: id } }); // sign them out everywhere
}

export async function changeOwnPassword(actor: Actor, current: string, next: string) {
  if (!(await verifyPassword(current, actor.passwordHash))) throw badRequest("err.wrongPassword");
  await prisma.member.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(next) } });
  // Other browsers signed in as this member are signed out; this one stays.
  await prisma.session.deleteMany({ where: { memberId: actor.id, NOT: { id: actor.sessionId } } });
}

/* ---------------- projects ---------------- */

export async function listProjects(actor: Actor) {
  return (await prisma.project.findMany({ where: projectScope(actor), include: withMembers, orderBy: { createdAt: "desc" } })).map(toProject);
}

export async function getProject(actor: Actor, id: string) {
  const p = await prisma.project.findFirst({ where: { id, ...projectScope(actor) }, include: withMembers });
  if (!p) throw notFound();
  return toProject(p);
}

export async function createProject(actor: Actor, { memberIds, ...input }: z.infer<typeof projectBody>) {
  requireAdmin(actor, "err.createProjects");
  const p = await prisma.project.create({ data: { ...input, members: { connect: memberIds.map((id) => ({ id })) } }, include: withMembers });
  await log(actor, "created project", p.name, { projectId: p.id });
  return toProject(p);
}

export async function updateProject(actor: Actor, id: string, { memberIds, ...input }: z.infer<typeof projectBody>) {
  requireAdmin(actor, "err.editProjects");
  const p = await prisma.project.update({ where: { id }, data: { ...input, members: { set: memberIds.map((m) => ({ id: m })) } }, include: withMembers });
  await log(actor, "updated project", p.name, { projectId: p.id });
  return toProject(p);
}

export async function deleteProject(actor: Actor, id: string) {
  requireAdmin(actor, "err.deleteProjects");
  const files = await prisma.attachment.findMany({ where: { task: { projectId: id } }, select: { storageKey: true } });
  const p = await prisma.project.delete({ where: { id } }); // tasks, comments and attachment rows cascade
  await removeFiles(files.map((f) => f.storageKey));
  await log(actor, "deleted project", p.name);
}

/* ---------------- tasks ---------------- */

export async function listTasks(actor: Actor) {
  return (await prisma.task.findMany({ where: taskScope(actor), include: taskInclude, orderBy: { order: "asc" } })).map(toTask);
}

/** A task the actor may see (to read, comment on, view history). */
export async function findVisibleTask(actor: Actor, id: string) {
  const task = await prisma.task.findFirst({ where: { id, ...taskScope(actor) } });
  if (!task) throw notFound("err.taskNotFound");
  return task;
}

/** A task the actor may change. */
export async function findEditableTask(actor: Actor, id: string) {
  const task = await findVisibleTask(actor, id);
  if (!isAdmin(actor) && task.assigneeId !== actor.id) throw forbidden("err.notYourTask");
  return task;
}

/** Project and assignee checks: employees only in their projects, only assigning themselves. */
async function checkTaskInput(actor: Actor, input: Partial<TaskBody>) {
  if (input.projectId) {
    const project = await prisma.project.findFirst({ where: { id: input.projectId, ...projectScope(actor) } });
    if (!project) throw isAdmin(actor) ? notFound() : forbidden("err.notYourProject");
  }
  if (input.assigneeId && !(await prisma.member.findUnique({ where: { id: input.assigneeId } }))) throw badRequest();
  if (!isAdmin(actor) && "assigneeId" in input && input.assigneeId !== actor.id) throw forbidden("err.assignSelf");
  if (input.labelIds?.length && (await prisma.label.count({ where: { id: { in: input.labelIds } } })) !== new Set(input.labelIds).size) throw badRequest();
}

/** Blockers must be other tasks in the same project, without creating a loop (A waits for B waits for A). */
async function checkDependencies(taskId: string | null, projectId: string, blockedByIds: string[]) {
  if (!blockedByIds.length) return;
  if (taskId && blockedByIds.includes(taskId)) throw badRequest("err.dependencyCycle");
  const inProject = await prisma.task.findMany({ where: { projectId }, select: { id: true, blockedBy: { select: { id: true } } } });
  const graph = new Map(inProject.map((t) => [t.id, t.blockedBy.map((b) => b.id)]));
  if (blockedByIds.some((id) => !graph.has(id))) throw badRequest("err.dependencyProject");
  if (!taskId) return; // a new task can't be part of a loop yet
  // Would any blocker (transitively) wait for this task?
  const seen = new Set<string>();
  const stack = [...blockedByIds];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === taskId) throw badRequest("err.dependencyCycle");
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...(graph.get(id) ?? []));
  }
}

/** A task can't be marked done while something it waits for is still open. */
async function checkCanComplete(taskId: string, blockedByIds?: string[]) {
  const where: Prisma.TaskWhereInput = blockedByIds ? { id: { in: blockedByIds } } : { blocking: { some: { id: taskId } } };
  const open = await prisma.task.findFirst({ where: { ...where, status: { not: "done" } }, select: { title: true } });
  if (open) throw badRequest("err.blocked", { title: open.title });
}

function nextDueDate(dueDate: string | null, recurrence: Recurrence) {
  const base = dueDate ? parseISO(dueDate) : new Date();
  const next = recurrence === "daily" ? addDays(base, 1) : recurrence === "weekly" ? addWeeks(base, 1) : addMonths(base, 1);
  return format(next, "yyyy-MM-dd");
}

/** Completing a repeating task creates the next one: same details, fresh checklist, next due date. */
async function spawnNextOccurrence(actor: Actor, task: TaskRow, tx: Tx) {
  if (task.recurrence === "none") return;
  const labels = await tx.label.findMany({ where: { tasks: { some: { id: task.id } } }, select: { id: true } });
  const max = await tx.task.aggregate({ _max: { order: true } });
  const subtasks = (JSON.parse(task.subtasks) as { id: string; title: string }[]).map((s) => ({ ...s, done: false }));
  const next = await tx.task.create({
    data: {
      projectId: task.projectId,
      title: task.title,
      description: task.description,
      status: "todo",
      priority: task.priority,
      assigneeId: task.assigneeId,
      dueDate: nextDueDate(task.dueDate, task.recurrence as Recurrence),
      recurrence: task.recurrence,
      subtasks: JSON.stringify(subtasks),
      order: (max._max.order ?? -1) + 1,
      labels: { connect: labels },
    },
  });
  await log(actor, "created", next.title, { projectId: next.projectId, taskId: next.id }, tx);
}

const relationData = (input: Partial<TaskBody>, mode: "connect" | "set") => ({
  ...(input.labelIds ? { labels: { [mode]: input.labelIds.map((id) => ({ id })) } } : {}),
  ...(input.blockedByIds ? { blockedBy: { [mode]: input.blockedByIds.map((id) => ({ id })) } } : {}),
});

export async function createTask(actor: Actor, input: TaskBody) {
  await checkTaskInput(actor, input);
  await checkDependencies(null, input.projectId, input.blockedByIds);
  if (input.status === "done") await checkCanComplete("", input.blockedByIds);
  const { labelIds: _l, blockedByIds: _b, subtasks, ...fields } = input;
  const task = await prisma.$transaction(async (tx) => {
    const max = await tx.task.aggregate({ _max: { order: true } });
    const created = await tx.task.create({
      data: {
        ...fields,
        subtasks: JSON.stringify(subtasks),
        order: (max._max.order ?? -1) + 1,
        completedAt: input.status === "done" ? new Date() : null,
        ...relationData(input, "connect"),
      },
      include: taskInclude,
    });
    await log(actor, "created", created.title, { projectId: created.projectId, taskId: created.id }, tx);
    await notify(actor, created, [{ memberId: created.assigneeId, type: "assigned" }], tx);
    return created;
  });
  return toTask(task);
}

export async function updateTask(actor: Actor, id: string, patch: Partial<TaskBody>) {
  const before = await findEditableTask(actor, id);
  await checkTaskInput(actor, patch);
  if (patch.projectId && patch.projectId !== before.projectId && !patch.blockedByIds) patch.blockedByIds = []; // dependencies don't cross projects
  if (patch.blockedByIds) await checkDependencies(id, patch.projectId ?? before.projectId, patch.blockedByIds);
  const completing = patch.status === "done" && before.status !== "done";
  if (completing) await checkCanComplete(id, patch.blockedByIds);

  const { labelIds: _l, blockedByIds: _b, subtasks, ...fields } = patch;
  const statusChanged = patch.status && patch.status !== before.status;
  const task = await prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id },
      data: {
        ...fields,
        ...(subtasks ? { subtasks: JSON.stringify(subtasks) } : {}),
        ...(statusChanged ? { completedAt: patch.status === "done" ? new Date() : null } : {}),
        ...relationData(patch, "set"),
      },
      include: taskInclude,
    });
    if (statusChanged) await log(actor, movedTo(patch.status!), before.title, { projectId: before.projectId, taskId: id }, tx);
    if (completing) await spawnNextOccurrence(actor, updated, tx);
    if (patch.assigneeId && patch.assigneeId !== before.assigneeId) await notify(actor, updated, [{ memberId: patch.assigneeId, type: "assigned" }], tx);
    return updated;
  });
  return toTask(task);
}

/** Moves a task to a column, just before `beforeId` (or to the end). Re-numbers that column. */
export async function moveTask(actor: Actor, id: string, status: TaskStatus, beforeId: string | null) {
  const task = await findEditableTask(actor, id);
  const completing = status === "done" && task.status !== "done";
  if (completing) await checkCanComplete(id);
  await prisma.$transaction(async (tx) => {
    const column = await tx.task.findMany({ where: { projectId: task.projectId, status, NOT: { id } }, orderBy: { order: "asc" }, select: { id: true } });
    const at = beforeId ? column.findIndex((t) => t.id === beforeId) : -1;
    column.splice(at < 0 ? column.length : at, 0, { id });
    for (const [i, t] of column.entries()) {
      await tx.task.update({
        where: { id: t.id },
        data: t.id === id && task.status !== status ? { order: i, status, completedAt: status === "done" ? new Date() : null } : { order: i },
      });
    }
    if (task.status !== status) await log(actor, movedTo(status), task.title, { projectId: task.projectId, taskId: id }, tx);
    if (completing) await spawnNextOccurrence(actor, task, tx);
  });
}

export async function deleteTask(actor: Actor, id: string) {
  const task = await findEditableTask(actor, id);
  const files = await prisma.attachment.findMany({ where: { taskId: id }, select: { storageKey: true } });
  await prisma.task.delete({ where: { id } }); // comments and attachment rows cascade
  await removeFiles(files.map((f) => f.storageKey));
  await log(actor, "deleted", task.title, { projectId: task.projectId });
}

export async function bulkUpdateTasks(actor: Actor, ids: string[], status: TaskStatus) {
  const tasks = await prisma.task.findMany({ where: { id: { in: ids }, ...taskScope(actor) } });
  if (tasks.length !== new Set(ids).size) throw notFound("err.taskNotFound");
  if (!isAdmin(actor) && tasks.some((t) => t.assigneeId !== actor.id)) throw forbidden("err.notYourTask");
  const completing = status === "done" ? tasks.filter((t) => t.status !== "done") : [];
  for (const t of completing) {
    // Blockers that are completed in the same batch count as done.
    const open = await prisma.task.findFirst({ where: { blocking: { some: { id: t.id } }, status: { not: "done" }, id: { notIn: ids } }, select: { title: true } });
    if (open) throw badRequest("err.blocked", { title: open.title });
  }
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    for (const t of tasks) {
      await tx.task.update({ where: { id: t.id }, data: { status, completedAt: status === "done" ? t.completedAt ?? now : null } });
    }
    for (const t of completing) await spawnNextOccurrence(actor, t, tx);
    await log(actor, status === "done" ? `completed ${ids.length} tasks` : `updated ${ids.length} tasks`, "", {}, tx);
  });
}

/* ---------------- activity ---------------- */

export async function listActivity(actor: Actor) {
  const where: Prisma.ActivityWhereInput = isAdmin(actor)
    ? {}
    : {
        OR: [
          { memberId: actor.id },
          { projectId: { in: (await prisma.project.findMany({ where: projectScope(actor), select: { id: true } })).map((p) => p.id) } },
        ],
      };
  return (await prisma.activity.findMany({ where, orderBy: { createdAt: "desc" }, take: 60 })).map(toActivity);
}

/** One task's history, newest first. */
export async function taskActivity(actor: Actor, taskId: string) {
  await findVisibleTask(actor, taskId);
  return (await prisma.activity.findMany({ where: { taskId }, orderBy: { createdAt: "desc" }, take: 100 })).map(toActivity);
}
