import { expect, test } from "@playwright/test";
import { ADMIN, signIn } from "./helpers";

test("switching to Arabic turns the app right-to-left and is remembered", async ({ page }) => {
  await signIn(page, ADMIN);
  const html = page.locator("html");
  await expect(html).toHaveAttribute("dir", "ltr");

  await page.getByRole("button", { name: "Switch to Arabic" }).click();
  await expect(html).toHaveAttribute("dir", "rtl");
  await expect(html).toHaveAttribute("lang", "ar");
  await expect(page.getByRole("heading", { level: 1, name: /يا Anas$/ })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "القائمة الرئيسية" }).getByRole("link", { name: "المشاريع" })).toBeVisible();

  // The choice survives a reload, and the layout is right-to-left from the first paint.
  await page.reload();
  await expect(html).toHaveAttribute("dir", "rtl");
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { level: 1, name: "كل المهام" })).toBeVisible();

  // And back to English.
  await page.getByRole("button", { name: "التبديل إلى الإنجليزية" }).click();
  await expect(html).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1, name: "All tasks" })).toBeVisible();
});

test("form and server errors are shown in Arabic", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Switch to Arabic" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  // Checked in the browser (zod).
  await page.getByRole("button", { name: "تسجيل الدخول" }).last().click();
  await expect(page.getByText("أدخل بريدًا إلكترونيًا صحيحًا")).toBeVisible();

  // Checked by Laravel, which answers in the language the app asks for.
  await page.getByLabel("البريد الإلكتروني").fill(ADMIN.email);
  await page.getByLabel("كلمة المرور").fill("wrong-password");
  await page.getByRole("button", { name: "تسجيل الدخول" }).last().click();
  await expect(page.getByText("البريد الإلكتروني أو كلمة المرور غير صحيحة.")).toBeVisible();
});
