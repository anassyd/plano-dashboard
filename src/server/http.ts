import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { Prisma } from "@prisma/client";
import { ApiError } from "@/server/errors";
import { getActor, type Actor } from "@/server/auth";
import { ensureSeeded } from "@/server/seed";

type Params = Record<string, string>;
type Ctx<A> = { req: NextRequest; params: Params; actor: A };

/** Header the browser app sends on every change. Other sites can't add custom headers to cross-site requests (CSRF). */
export const CSRF_HEADER = "x-plano";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status });

function handle<A>(load: (req: NextRequest) => Promise<A>, fn: (ctx: Ctx<A>) => Promise<unknown>) {
  return async (req: NextRequest, { params }: { params: Params }) => {
    try {
      if (req.method !== "GET" && req.headers.get(CSRF_HEADER) !== "1") throw new ApiError(403, "err.forbidden");
      await ensureSeeded();
      const actor = await load(req);
      const result = await fn({ req, params: params ?? {}, actor });
      if (result instanceof Response) return result;
      return result === undefined ? new NextResponse(null, { status: 204 }) : json(result);
    } catch (e) {
      if (e instanceof ApiError) return json({ error: e.key, vars: e.vars }, e.status);
      if (e instanceof ZodError) return json({ error: e.issues[0]?.message ?? "err.badRequest", field: e.issues[0]?.path.join(".") }, 400);
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return json({ error: "err.notFound" }, 404);
      if (e instanceof SyntaxError) return json({ error: "err.badRequest" }, 400);
      console.error("[plano] API error", req.method, req.nextUrl.pathname, e);
      return json({ error: "err.generic" }, 500);
    }
  };
}

/** A route that needs a signed-in member. */
export const authed = (fn: (ctx: Ctx<Actor>) => Promise<unknown>) =>
  handle(async (req) => {
    const actor = await getActor(req);
    if (!actor) throw new ApiError(401, "err.signInFirst");
    return actor;
  }, fn);

/** A route anyone can call (sign-in, forgot password). */
export const open = (fn: (ctx: Ctx<Actor | null>) => Promise<unknown>) => handle(getActor, fn);

/** Parses and validates the JSON body. Validation messages are i18n keys. */
export async function body<S extends ZodTypeAny>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  return schema.parse(await req.json());
}

export const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.ip || "local";
