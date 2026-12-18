import { expect, test } from "@playwright/test";
import { resetLinkFor } from "./helpers";

test("a forgotten password is reset with the emailed link, which works once", async ({ page }) => {
  const email = `reset-${Date.now()}@example.com`;
  // An account of its own, so the demo passwords other tests use stay the same.
  const created = await page.request.post("/api/register", {
    data: { name: "Reset Tester", email, role: "", password: "old-password" },
    headers: { Accept: "application/json" },
  });
  expect(created.status()).toBe(201);

  await page.goto("/login");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send link" }).click();
  await expect(page.getByRole("status")).toContainText("we sent it a link");

  const link = await resetLinkFor(email);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await page.getByLabel("New password").fill("brand-new-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Your password has been changed")).toBeVisible();

  // The new password works; the old one doesn't.
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("old-password");
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByText("Wrong email or password.")).toBeVisible();
  await page.getByLabel("Password").fill("brand-new-password");
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(page.getByRole("heading", { level: 1, name: /, Reset$/ })).toBeVisible({ timeout: 30_000 });

  // The same link can't be used twice.
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto(link);
  await page.getByLabel("New password").fill("another-password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("This reset link is invalid or has expired.")).toBeVisible();
});
