import { expect, test } from "@playwright/test";
import { ADMIN, MEMBER, signIn } from "./helpers";

test("the admin sees every project and the admin-only controls", async ({ page }) => {
  await signIn(page, ADMIN);

  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(6);

  await page.getByRole("heading", { level: 3, name: "Internal HR portal" }).click();
  // The dev server compiles the project page on its first visit, which can take a while.
  await expect(page).toHaveURL(/\/projects\/\d+$/, { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Delete project" })).toBeVisible();

  await page.goto("/team");
  await expect(page.getByRole("button", { name: "Add member" })).toBeVisible();

  await page.goto("/settings");
  await expect(page.getByRole("button", { name: "Restore demo data" })).toBeVisible();
});

test("a member only sees their projects and no admin controls", async ({ page }) => {
  await signIn(page, MEMBER);

  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(4);
  await expect(page.getByRole("heading", { level: 3, name: "Internal HR portal" })).toHaveCount(0);

  await page.getByRole("heading", { level: 3, name: "Souq storefront v2" }).click();
  await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete project" })).toHaveCount(0);

  await page.goto("/team");
  await expect(page.getByRole("heading", { name: "Team" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add member" })).toHaveCount(0);

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Restore demo data" })).toHaveCount(0);
});

test("a task created in the UI is saved on the server", async ({ page }) => {
  const title = `E2E task ${Date.now()}`;
  await signIn(page, ADMIN);

  await page.getByRole("banner").getByRole("button", { name: "New task" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Project").selectOption({ label: "Marketing site refresh" });

  // Only the project's members can be assigned (Mona and Youssef).
  const assignee = dialog.getByLabel("Assignee");
  await expect(assignee.locator("option")).toHaveText(["Unassigned", "Mona Adel", "Youssef Ali"]);
  await assignee.selectOption({ label: "Mona Adel" });
  await dialog.getByRole("button", { name: "Create task" }).click();
  await expect(page.getByText("Task created")).toBeVisible();

  // A fresh page load reads it back from the API.
  await page.goto("/tasks");
  await page.getByLabel("Search tasks").fill(title);
  await expect(page.getByText(title)).toBeVisible();

  // Mona is in that project, so she sees the task assigned to her.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, MEMBER);
  await page.goto("/tasks");
  await page.getByLabel("Search tasks").fill(title);
  await expect(page.getByText(title)).toBeVisible();
});
