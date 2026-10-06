import { body, clientIp, open } from "@/server/http";
import { forgotBody } from "@/server/schemas";
import { requestPasswordReset } from "@/server/account";

export const dynamic = "force-dynamic";

export const POST = open(async ({ req }) => {
  const { email, locale } = await body(req, forgotBody);
  await requestPasswordReset(req, email, locale, clientIp(req));
});
