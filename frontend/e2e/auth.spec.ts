import { expect, test } from "@playwright/test";
import { ADMIN, signIn } from "./helpers";

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/projects");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("tab", { name: "Sign in" })).toBeVisible();
});

test("a wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(ADMIN.email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("signing in keeps the session in an httpOnly cookie, not in page storage", async ({ page, context }) => {
  await signIn(page, ADMIN);

  const session = (await context.cookies()).find((c) => c.name === "plano-session");
  expect(session, "Laravel session cookie").toBeTruthy();
  expect(session!.httpOnly).toBe(true);

  // Page scripts can't read it, and nothing auth-related is kept in localStorage.
  expect(await page.evaluate(() => document.cookie)).not.toContain("plano-session");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(/token/i);

  // The session survives a reload.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: /, Anas$/ })).toBeVisible();
});

test("signing out ends the session", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
});

test("a new account can register and is a regular member", async ({ page }) => {
  const email = `new-${Date.now()}@example.com`;
  await page.goto("/login");
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("Full name").fill("Test Person");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("secret123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /, Test$/ })).toBeVisible();
  await page.goto("/team");
  await expect(page.getByRole("button", { name: "Add member" })).toHaveCount(0);
});
