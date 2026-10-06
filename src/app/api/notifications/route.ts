import { authed } from "@/server/http";
import { listNotifications } from "@/server/collab";

export const dynamic = "force-dynamic";

export const GET = authed(async ({ actor }) => listNotifications(actor));
