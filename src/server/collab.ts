import { prisma } from "@/server/db";
import { isAdmin, type Actor } from "@/server/auth";
import { badRequest, forbidden, notFound } from "@/server/errors";
import { notify } from "@/server/notify";
import { MAX_ATTACHMENTS_PER_TASK, MAX_UPLOAD_BYTES, readFile, removeFiles, saveFile } from "@/server/storage";
import { toAttachment, toComment, toLabel, toNotification } from "@/server/serialize";
import { findEditableTask, findVisibleTask, requireAdmin } from "@/server/service";

/* ---------------- comments ---------------- */

export async function listComments(actor: Actor, taskId: string) {
  await findVisibleTask(actor, taskId);
  return (await prisma.comment.findMany({ where: { taskId }, orderBy: { createdAt: "asc" } })).map(toComment);
}

/**
 * Anyone who can see a task can comment on it. Mentioned members are notified (and emailed);
 * the assignee is told about other comments on their task.
 */
export async function addComment(actor: Actor, taskId: string, body: string, mentionIds: string[]) {
  const task = await findVisibleTask(actor, taskId);
  // Only keep mentions of real members who can see this task.
  const mentioned = await prisma.member.findMany({
    where: { id: { in: [...new Set(mentionIds)] }, OR: [{ access: "admin" }, { projects: { some: { id: task.projectId } } }] },
    select: { id: true },
  });
  const mentions = mentioned.map((m) => m.id);
  const comment = await prisma.$transaction(async (tx) => {
    const c = await tx.comment.create({ data: { taskId, authorId: actor.id, body, mentions: JSON.stringify(mentions) } });
    await tx.activity.create({ data: { memberId: actor.id, verb: "commented on", target: task.title, projectId: task.projectId, taskId } });
    await notify(actor, task, [...mentions.map((memberId) => ({ memberId, type: "mentioned" as const })), { memberId: task.assigneeId, type: "commented" }], tx);
    return c;
  });
  return toComment(comment);
}

export async function deleteComment(actor: Actor, id: string) {
  const comment = await prisma.comment.findUnique({ where: { id } });
  if (!comment) throw notFound();
  await findVisibleTask(actor, comment.taskId);
  if (!isAdmin(actor) && comment.authorId !== actor.id) throw forbidden("err.notYourComment");
  await prisma.comment.delete({ where: { id } });
}

/* ---------------- attachments ---------------- */

export async function listAttachments(actor: Actor, taskId: string) {
  await findVisibleTask(actor, taskId);
  return (await prisma.attachment.findMany({ where: { taskId }, orderBy: { createdAt: "asc" } })).map(toAttachment);
}

/** Uploading needs the right to change the task (assignee or admin). */
export async function addAttachment(actor: Actor, taskId: string, file: File) {
  const task = await findEditableTask(actor, taskId);
  if (file.size === 0) throw badRequest();
  if (file.size > MAX_UPLOAD_BYTES) throw badRequest("err.fileTooBig", { mb: MAX_UPLOAD_BYTES / 1024 / 1024 });
  if ((await prisma.attachment.count({ where: { taskId } })) >= MAX_ATTACHMENTS_PER_TASK) throw badRequest("err.tooManyFiles", { n: MAX_ATTACHMENTS_PER_TASK });
  const name = file.name.replace(/[\\/\r\n"]/g, "_").slice(0, 200) || "file";
  const storageKey = await saveFile(Buffer.from(await file.arrayBuffer()));
  try {
    const a = await prisma.attachment.create({
      data: { taskId, uploaderId: actor.id, name, size: file.size, mime: file.type || "application/octet-stream", storageKey },
    });
    await prisma.activity.create({ data: { memberId: actor.id, verb: "attached", target: name, projectId: task.projectId, taskId } });
    return toAttachment(a);
  } catch (e) {
    await removeFiles([storageKey]);
    throw e;
  }
}

/** The file, for anyone who can see the task. Always a download, never rendered inline (no stored XSS). */
export async function readAttachment(actor: Actor, id: string) {
  const a = await prisma.attachment.findUnique({ where: { id } });
  if (!a) throw notFound();
  await findVisibleTask(actor, a.taskId);
  return { meta: a, data: await readFile(a.storageKey).catch(() => { throw notFound(); }) };
}

export async function deleteAttachment(actor: Actor, id: string) {
  const a = await prisma.attachment.findUnique({ where: { id } });
  if (!a) throw notFound();
  await findVisibleTask(actor, a.taskId);
  if (!isAdmin(actor) && a.uploaderId !== actor.id) throw forbidden("err.notYourFile");
  await prisma.attachment.delete({ where: { id } });
  await removeFiles([a.storageKey]);
}

/* ---------------- labels ---------------- */

export async function listLabels() {
  return (await prisma.label.findMany({ orderBy: { name: "asc" } })).map(toLabel);
}

export async function createLabel(actor: Actor, name: string, color: string) {
  requireAdmin(actor, "err.manageLabels");
  if (await prisma.label.findFirst({ where: { name } })) throw badRequest("err.labelTaken", { name });
  return toLabel(await prisma.label.create({ data: { name, color } }));
}

export async function deleteLabel(actor: Actor, id: string) {
  requireAdmin(actor, "err.manageLabels");
  await prisma.label.delete({ where: { id } }); // removed from tasks automatically
}

/* ---------------- notifications ---------------- */

export async function listNotifications(actor: Actor) {
  const [items, unread] = await Promise.all([
    prisma.notification.findMany({ where: { memberId: actor.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.notification.count({ where: { memberId: actor.id, read: false } }),
  ]);
  return { items: items.map(toNotification), unread };
}

/** Marks the given notifications (or all of them) as read. Only ever touches the actor's own. */
export async function markNotificationsRead(actor: Actor, ids?: string[]) {
  await prisma.notification.updateMany({ where: { memberId: actor.id, read: false, ...(ids ? { id: { in: ids } } : {}) }, data: { read: true } });
}

