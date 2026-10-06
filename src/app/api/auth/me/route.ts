import { open } from "@/server/http";
import { toMember } from "@/server/serialize";

export const dynamic = "force-dynamic";

/** The signed-in member, or null. */
export const GET = open(async ({ actor }) => (actor ? toMember(actor) : null));
