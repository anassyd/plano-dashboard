import { open } from "@/server/http";
import { signOut } from "@/server/account";

export const dynamic = "force-dynamic";

export const POST = open(async ({ actor }) => signOut(actor?.sessionId));
