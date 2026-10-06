import { authed, body } from "@/server/http";
import { changePasswordBody } from "@/server/schemas";
import { changeOwnPassword } from "@/server/service";

export const dynamic = "force-dynamic";

export const POST = authed(async ({ req, actor }) => {
  const { current, next } = await body(req, changePasswordBody);
  await changeOwnPassword(actor, current, next);
});
