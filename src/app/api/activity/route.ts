import { authed } from "@/server/http";
import { listActivity } from "@/server/service";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor }) => listActivity(actor));
