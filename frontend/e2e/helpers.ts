import fs from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

/** The test API writes its emails here (see playwright.config.ts). */
export const MAIL_LOG = path.resolve(__dirname, "../../backend/storage/logs/mail-e2e.log");

/**
 * The password reset link most recently emailed to this address. The log holds raw MIME messages, whose
 * quoted-printable encoding wraps long lines ("=" at line end) and writes "=" as "=3D".
 */
export async function resetLinkFor(email: string): Promise<string> {
  const wanted = encodeURIComponent(email);
  let link: string | undefined;
  await expect.poll(() => {
    const raw = fs.existsSync(MAIL_LOG) ? fs.readFileSync(MAIL_LOG, "utf8") : "";
    const text = raw.replace(/=\r?\n/g, "").replace(/=3D/g, "=").replace(/&amp;/g, "&");
    const links = [...text.matchAll(/https?:\/\/[^\s"<>]+\/reset-password\?token=[0-9a-f]+&email=([^\s"<>&]+)/g)].filter((m) => m[1] === wanted);
    link = links.at(-1)?.[0];
    return link;
  }, { timeout: 15_000 }).toBeTruthy();
  return link!;
}

/** Demo accounts from backend/database/seeders/DemoData.php. */
export const ADMIN = { email: "anas@plano.dev", password: "password", firstName: "Anas" };
export const MEMBER = { email: "mona@plano.dev", password: "password", firstName: "Mona" };

export async function signIn(page: Page, account: { email: string; password: string; firstName: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1, name: new RegExp(`, ${account.firstName}$`) })).toBeVisible({ timeout: 30_000 }); // the dev server compiles pages on first visit
}
