import { expect, type Page } from "@playwright/test";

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
