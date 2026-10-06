import { open } from "@/server/http";
import { config } from "@/server/config";
import { prisma } from "@/server/db";
import { createSeed, DEMO_PASSWORD } from "@/lib/seed";

export const dynamic = "force-dynamic";

/** In demo mode: the sample accounts listed on the sign-in screen. Otherwise nothing. */
export const GET = open(async () => {
  if (!config.demoMode) return { enabled: false, password: null, accounts: [] };
  const emails = createSeed().members.map((m) => m.email);
  const accounts = await prisma.member.findMany({
    where: { email: { in: emails } },
    select: { id: true, name: true, email: true, color: true, access: true },
    orderBy: { createdAt: "asc" },
  });
  return { enabled: true, password: DEMO_PASSWORD, accounts };
});
