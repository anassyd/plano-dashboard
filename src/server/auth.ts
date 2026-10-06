import type { NextRequest, NextResponse } from "next/server";
import type { Member as MemberRow } from "@prisma/client";
import { config, SESSION_COOKIE } from "@/server/config";
import { newToken, sha256 } from "@/server/crypto";
import { prisma } from "@/server/db";

export type Actor = MemberRow & { sessionId: string };

const cookieOptions = (expires: Date) => ({
  httpOnly: true, // not readable from JavaScript
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  expires,
});

/** Creates a session row and puts its token in an httpOnly cookie on the response. */
export async function startSession(res: NextResponse, memberId: string) {
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + config.sessionDays * 86_400_000);
  await prisma.session.create({ data: { id: hash, memberId, expiresAt } });
  res.cookies.set(SESSION_COOKIE, token, cookieOptions(expiresAt));
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, "", cookieOptions(new Date(0)));
}

/** The signed-in member for this request, or null. Expired sessions are removed. */
export async function getActor(req: NextRequest): Promise<Actor | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({ where: { id: sha256(token) }, include: { member: true } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return { ...session.member, sessionId: session.id };
}

export const isAdmin = (actor: MemberRow) => actor.access === "admin";
