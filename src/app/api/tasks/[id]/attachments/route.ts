import { authed } from "@/server/http";
import { badRequest } from "@/server/errors";
import { MAX_UPLOAD_BYTES } from "@/server/storage";
import { addAttachment, listAttachments } from "@/server/collab";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor, params }) => listAttachments(actor, params.id));

/** multipart/form-data with one "file" field. */
export const POST = authed(async ({ req, actor, params }) => {
  // Refuse oversized uploads before reading them into memory.
  if (Number(req.headers.get("content-length") ?? 0) > MAX_UPLOAD_BYTES + 64 * 1024) throw badRequest("err.fileTooBig", { mb: MAX_UPLOAD_BYTES / 1024 / 1024 });
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) throw badRequest();
  return addAttachment(actor, params.id, file);
});
