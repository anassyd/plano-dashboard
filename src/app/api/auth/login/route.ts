import { body, clientIp, open } from "@/server/http";
import { loginBody } from "@/server/schemas";
import { signIn } from "@/server/account";

export const dynamic = "force-dynamic";

export const POST = open(async ({ req }) => {
  const { email, password } = await body(req, loginBody);
  return signIn(email, password, clientIp(req));
});
