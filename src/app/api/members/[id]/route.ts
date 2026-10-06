import { authed, body } from "@/server/http";
import { memberPatchBody } from "@/server/schemas";
import { removeMember, requireAdmin, updateMember } from "@/server/service";

export const dynamic = "force-dynamic";

export const PATCH = authed(async ({ req, actor, params }) => {
  if (params.id !== actor.id) requireAdmin(actor, "err.editMembers"); // before parsing
  return updateMember(actor, params.id, await body(req, memberPatchBody));
});
export const DELETE = authed(async ({ actor, params }) => removeMember(actor, params.id));
