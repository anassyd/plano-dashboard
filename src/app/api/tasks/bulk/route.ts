import { authed, body } from "@/server/http";
import { bulkBody } from "@/server/schemas";
import { bulkUpdateTasks } from "@/server/service";

export const dynamic = "force-dynamic";

export const POST = authed(async ({ req, actor }) => {
  const { ids, patch } = await body(req, bulkBody);
  await bulkUpdateTasks(actor, ids, patch.status);
});
