import type { Key } from "@/lib/i18n";

/**
 * An error the client can show. `key` is an i18n key (src/lib/i18n/en.ts); the browser translates it,
 * so the server never needs to know the user's language.
 */
export class ApiError extends Error {
  constructor(public status: number, public key: Key, public vars?: Record<string, string | number>) {
    super(key);
  }
}

export const forbidden = (key: Key = "err.forbidden") => new ApiError(403, key);
export const notFound = (key: Key = "err.notFound") => new ApiError(404, key);
export const badRequest = (key: Key = "err.badRequest", vars?: Record<string, string | number>) => new ApiError(400, key, vars);
