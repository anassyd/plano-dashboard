import { authed } from "@/server/http";
import { taskActivity } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor, params }) => taskActivity(actor, params.id));
