import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/server/config";
import { prisma } from "@/server/db";
import { hashPassword, newToken, sha256, verifyPassword } from "@/server/crypto";
import { clearSessionCookie, startSession } from "@/server/auth";
import { ApiError, badRequest } from "@/server/errors";
import { clearFailures, isLimited, recordFailure } from "@/server/rate-limit";
import { resetPasswordEmail, sendMail } from "@/server/mail";
import { toMember } from "@/server/serialize";

// A real hash of a random password, so unknown emails take as long to check as known ones.
const dummyHash = hashPassword(newToken().token);

export async function signIn(email: string, password: string, ip: string) {
  const key = `login:${email}:${ip}`;
  if (isLimited(key, config.loginAttempts)) throw new ApiError(429, "err.tooManyAttempts");
  const member = await prisma.member.findUnique({ where: { email } });
  const ok = await verifyPassword(password, member?.passwordHash ?? (await dummyHash));
  if (!member || !ok) {
    recordFailure(key, config.loginLockMinutes);
    // Same message for both cases so the form doesn't reveal which emails exist.
    throw new ApiError(401, "err.wrongLogin");
  }
  clearFailures(key);
  const res = NextResponse.json(toMember(member));
  await startSession(res, member.id);
  return res;
}

export async function signOut(sessionId: string | undefined) {
  if (sessionId) await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
  const res = new NextResponse(null, { status: 204 });
  clearSessionCookie(res);
  return res;
}

/** Emails a one-time reset link. Always succeeds, so it can't be used to find out which emails exist. */
export async function requestPasswordReset(req: NextRequest, email: string, locale: "en" | "ar", ip: string) {
  const key = `forgot:${ip}`;
  if (isLimited(key, 10)) throw new ApiError(429, "err.tooManyAttempts");
  recordFailure(key, 60); // counts every request: at most 10 emails per hour per IP
  const member = await prisma.member.findUnique({ where: { email } });
  if (!member) return;
  const { token, hash } = newToken();
  await prisma.passwordReset.create({ data: { id: hash, memberId: member.id, expiresAt: new Date(Date.now() + config.resetLinkMinutes * 60_000) } });
  const link = `${req.nextUrl.origin}/reset-password?token=${token}`;
  const mail = resetPasswordEmail(locale, member.name, link, config.resetLinkMinutes);
  await sendMail({ to: member.email, ...mail });
}

export async function resetPassword(token: string, password: string) {
  const reset = await prisma.passwordReset.findUnique({ where: { id: sha256(token) } });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) throw badRequest("reset.invalid");
  await prisma.$transaction([
    prisma.member.update({ where: { id: reset.memberId }, data: { passwordHash: await hashPassword(password) } }),
    prisma.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    prisma.session.deleteMany({ where: { memberId: reset.memberId } }), // sign out everywhere
  ]);
}
