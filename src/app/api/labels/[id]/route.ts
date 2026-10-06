import { authed } from "@/server/http";
import { deleteLabel } from "@/server/collab";

export const dynamic = "force-dynamic";

export const DELETE = authed(async ({ actor, params }) => deleteLabel(actor, params.id));
