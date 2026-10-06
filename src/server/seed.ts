import type { PrismaClient } from "@prisma/client";
import { createSeed } from "@/lib/seed";
import { config } from "@/server/config";
import { hashPassword } from "@/server/crypto";
import { prisma } from "@/server/db";
import { removeAllFiles } from "@/server/storage";

/** Replaces everything with the sample data from src/lib/seed.ts. Signs everyone out. */
export async function seedDemoData(db: PrismaClient = prisma) {
  const seed = createSeed();
  const hashes = Object.fromEntries(await Promise.all(seed.members.map(async (m) => [m.id, await hashPassword(seed.passwords[m.id])])));

  await db.$transaction(async (tx) => {
    await tx.notification.deleteMany();
    await tx.comment.deleteMany();
    await tx.attachment.deleteMany();
    await tx.activity.deleteMany();
    await tx.task.deleteMany();
    await tx.label.deleteMany();
    await tx.project.deleteMany();
    await tx.passwordReset.deleteMany();
    await tx.session.deleteMany();
    await tx.member.deleteMany();

    for (const [i, m] of seed.members.entries()) {
      // Keep the seed order on the team page.
      await tx.member.create({ data: { ...m, passwordHash: hashes[m.id], createdAt: new Date(Date.now() - (seed.members.length - i) * 1000) } });
    }
    for (const { memberIds, createdAt, ...p } of seed.projects) {
      await tx.project.create({ data: { ...p, createdAt: new Date(createdAt), members: { connect: memberIds.map((id) => ({ id })) } } });
    }
    for (const l of seed.labels) await tx.label.create({ data: l });
    for (const { labelIds, blockedByIds: _deps, commentCount: _c, attachmentCount: _a, ...t } of seed.tasks) {
      await tx.task.create({
        data: {
          ...t,
          subtasks: JSON.stringify(t.subtasks),
          labels: { connect: labelIds.map((id) => ({ id })) },
          createdAt: new Date(t.createdAt),
          completedAt: t.completedAt ? new Date(t.completedAt) : null,
        },
      });
    }
    // Dependencies after every task exists.
    for (const t of seed.tasks.filter((x) => x.blockedByIds.length)) {
      await tx.task.update({ where: { id: t.id }, data: { blockedBy: { connect: t.blockedByIds.map((id) => ({ id })) } } });
    }
    for (const c of seed.comments) {
      await tx.comment.create({ data: { ...c, mentions: JSON.stringify(c.mentions), createdAt: new Date(c.createdAt) } });
    }
    for (const a of seed.activity) {
      await tx.activity.create({ data: { ...a, createdAt: new Date(a.createdAt) } });
    }
  });
  await removeAllFiles();
}

let checked: Promise<void> | null = null;

/**
 * Runs once per server start: fills an empty database with demo data (demo mode),
 * or creates the first admin from PLANO_ADMIN_* (real mode).
 */
export function ensureSeeded() {
  checked ??= (async () => {
    if ((await prisma.member.count()) > 0) return;
    if (config.demoMode) return seedDemoData();
    const { name, email, password } = config.admin;
    if (!email || password.length < 6) {
      console.warn("[plano] The database has no members. Set PLANO_ADMIN_EMAIL and PLANO_ADMIN_PASSWORD (6+ characters) to create the first admin.");
      return;
    }
    await prisma.member.create({ data: { name, email, role: "Administrator", color: "#0F766E", access: "admin", passwordHash: await hashPassword(password) } });
    console.log(`[plano] Created the first admin: ${email}`);
  })().catch((e) => {
    checked = null; // try again on the next request
    throw e;
  });
  return checked;
}
