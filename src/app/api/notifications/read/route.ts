import { authed, body } from "@/server/http";
import { markReadBody } from "@/server/schemas";
import { markNotificationsRead } from "@/server/collab";

export const dynamic = "force-dynamic";

export const POST = authed(async ({ req, actor }) => {
  const { ids } = await body(req, markReadBody);
  await markNotificationsRead(actor, ids);
});
