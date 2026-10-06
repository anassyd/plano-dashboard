import { authed, body } from "@/server/http";
import { moveBody } from "@/server/schemas";
import { moveTask } from "@/server/service";

export const dynamic = "force-dynamic";

export const POST = authed(async ({ req, actor, params }) => {
  const { status, beforeId } = await body(req, moveBody);
  await moveTask(actor, params.id, status, beforeId);
});
