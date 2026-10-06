import { authed, body } from "@/server/http";
import { projectBody } from "@/server/schemas";
import { createProject, listProjects, requireAdmin } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor }) => listProjects(actor));
export const POST = authed(async ({ req, actor }) => {
  requireAdmin(actor, "err.createProjects"); // before parsing
  return createProject(actor, await body(req, projectBody));
});
