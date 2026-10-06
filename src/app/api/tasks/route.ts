import { authed, body } from "@/server/http";
import { taskBody } from "@/server/schemas";
import { createTask, listTasks } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor }) => listTasks(actor));
export const POST = authed(async ({ req, actor }) => createTask(actor, await body(req, taskBody)));
