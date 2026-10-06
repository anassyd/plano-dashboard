import { authed, body } from "@/server/http";
import { memberCreateBody } from "@/server/schemas";
import { createMember, listMembers, requireAdmin } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async () => listMembers());
export const POST = authed(async ({ req, actor }) => {
  requireAdmin(actor, "err.addMembers"); // before parsing: no validation hints for non-admins
  return createMember(actor, await body(req, memberCreateBody));
});
