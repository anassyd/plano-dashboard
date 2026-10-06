import { authed, body } from "@/server/http";
import { commentBody } from "@/server/schemas";
import { addComment, listComments } from "@/server/collab";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor, params }) => listComments(actor, params.id));
export const POST = authed(async ({ req, actor, params }) => {
  const { body: text, mentions } = await body(req, commentBody);
  return addComment(actor, params.id, text, mentions);
});
