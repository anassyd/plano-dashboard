import { authed } from "@/server/http";
import { deleteComment } from "@/server/collab";

export const dynamic = "force-dynamic";

export const DELETE = authed(async ({ actor, params }) => deleteComment(actor, params.id));
