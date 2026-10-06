import { authed, body } from "@/server/http";
import { labelBody } from "@/server/schemas";
import { createLabel, listLabels } from "@/server/collab";
import { requireAdmin } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async () => listLabels());
export const POST = authed(async ({ req, actor }) => {
  requireAdmin(actor, "err.manageLabels"); // before parsing
  const { name, color } = await body(req, labelBody);
  return createLabel(actor, name, color);
});
