import { authed, body } from "@/server/http";
import { projectBody } from "@/server/schemas";
import { deleteProject, getProject, requireAdmin, updateProject } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor, params }) => getProject(actor, params.id));
export const PUT = authed(async ({ req, actor, params }) => {
  requireAdmin(actor, "err.editProjects"); // before parsing
  return updateProject(actor, params.id, await body(req, projectBody));
});
export const DELETE = authed(async ({ actor, params }) => deleteProject(actor, params.id));
