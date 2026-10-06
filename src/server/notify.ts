import type { Member as MemberRow, Prisma } from "@prisma/client";
import type { NotificationType } from "@/lib/types";
import { config } from "@/server/config";
import { prisma } from "@/server/db";
import { notificationEmail, sendMail } from "@/server/mail";

type TaskRef = { id: string; title: string; projectId: string };

/** Which notification wins when someone qualifies for several (e.g. assigned and mentioned). */
const RANK: Record<NotificationType, number> = { mentioned: 3, assigned: 2, commented: 1 };
/** These also go out by email; "commented" stays in the app. */
const EMAILED: NotificationType[] = ["assigned", "mentioned"];

/**
 * Creates in-app notifications (never for the actor themselves) and emails the important ones.
 * Emails are sent in the background so a slow mail server doesn't slow down the request.
 */
export async function notify(actor: MemberRow, task: TaskRef, recipients: { memberId: string | null | undefined; type: NotificationType }[], tx: Prisma.TransactionClient = prisma) {
  const best = new Map<string, NotificationType>();
  for (const r of recipients) {
    if (!r.memberId || r.memberId === actor.id) continue;
    const prev = best.get(r.memberId);
    if (!prev || RANK[r.type] > RANK[prev]) best.set(r.memberId, r.type);
  }
  if (!best.size) return;

  await tx.notification.createMany({
    data: [...best].map(([memberId, type]) => ({ memberId, actorId: actor.id, type, taskId: task.id, projectId: task.projectId, text: task.title })),
  });

  const toEmail = [...best].filter(([, type]) => EMAILED.includes(type));
  if (!toEmail.length) return;
  const members = await tx.member.findMany({ where: { id: { in: toEmail.map(([id]) => id) } } });
  const link = `${config.appUrl}/projects/${task.projectId}?task=${task.id}`;
  for (const m of members) {
    const mail = notificationEmail(m.locale === "ar" ? "ar" : "en", best.get(m.id)!, actor.name, task.title, link);
    void sendMail({ to: m.email, ...mail }).catch((e) => console.error("[plano] notification email failed", e));
  }
}
