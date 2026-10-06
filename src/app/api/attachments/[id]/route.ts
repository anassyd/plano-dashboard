import { authed } from "@/server/http";
import { deleteAttachment, readAttachment } from "@/server/collab";

export const dynamic = "force-dynamic";

/** Downloads the file. Served as a generic download so browsers never run it as a page (no stored XSS). */
export const GET = authed(async ({ actor, params }) => {
  const { meta, data } = await readAttachment(actor, params.id);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(meta.name)}`,
      "Content-Length": String(data.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
});
export const DELETE = authed(async ({ actor, params }) => deleteAttachment(actor, params.id));
