import { authed, body } from "@/server/http";
import { adminPasswordBody } from "@/server/schemas";
import { adminSetPassword, requireAdmin } from "@/server/service";

export const dynamic = "force-dynamic";

/** An admin sets a new password for someone who forgot theirs. */
export const POST = authed(async ({ req, actor, params }) => {
  requireAdmin(actor, "err.resetPasswords"); // before parsing
  const { password } = await body(req, adminPasswordBody);
  await adminSetPassword(actor, params.id, password);
});
