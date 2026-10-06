import { authed, body } from "@/server/http";
import { taskPatchBody } from "@/server/schemas";
import { deleteTask, updateTask } from "@/server/service";

export const dynamic = "force-dynamic";

export const PATCH = authed(async ({ req, actor, params }) => updateTask(actor, params.id, await body(req, taskPatchBody)));
export const DELETE = authed(async ({ actor, params }) => deleteTask(actor, params.id));
