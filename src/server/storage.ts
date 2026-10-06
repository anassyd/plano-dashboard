import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

/**
 * Attachment files on local disk (UPLOAD_DIR, default ./uploads). File names are random, never taken from the
 * user, so there is no path traversal. For several servers or serverless hosting, swap this module for S3/R2.
 */
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "uploads");
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ATTACHMENTS_PER_TASK = 20;

const fileFor = (key: string) => path.join(UPLOAD_DIR, key);

export async function saveFile(data: Buffer) {
  const key = randomBytes(16).toString("hex");
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(fileFor(key), data, { flag: "wx" });
  return key;
}

export const readFile = (key: string) => fs.readFile(fileFor(key));

/** Removes files; missing ones are ignored (the database row is the source of truth). */
export async function removeFiles(keys: string[]) {
  await Promise.all(keys.map((k) => fs.rm(fileFor(k), { force: true })));
}

export const removeAllFiles = () => fs.rm(UPLOAD_DIR, { recursive: true, force: true });
