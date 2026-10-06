import { authed } from "@/server/http";
import { config } from "@/server/config";
import { prisma } from "@/server/db";
import { forbidden } from "@/server/errors";
import { seedDemoData } from "@/server/seed";

export const dynamic = "force-dynamic";

/** Admin, demo mode only: replace everything with the sample data. */
export const POST = authed(async ({ actor }) => {
  if (!config.demoMode) throw forbidden("err.demoDisabled");
  if (actor.access !== "admin") throw forbidden("err.restoreDemo");
  await seedDemoData();
  // Seeding signs everyone out. Keep this browser signed in if the same member exists in the sample data.
  if (await prisma.member.findUnique({ where: { id: actor.id } })) {
    await prisma.session.create({ data: { id: actor.sessionId, memberId: actor.id, expiresAt: new Date(Date.now() + config.sessionDays * 86_400_000) } });
  }
});
