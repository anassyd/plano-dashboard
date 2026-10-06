import { body, open } from "@/server/http";
import { resetBody } from "@/server/schemas";
import { resetPassword } from "@/server/account";

export const dynamic = "force-dynamic";

export const POST = open(async ({ req }) => {
  const { token, password } = await body(req, resetBody);
  await resetPassword(token, password);
});
