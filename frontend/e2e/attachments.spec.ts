import { expect, test } from "@playwright/test";
import { ADMIN, signIn } from "./helpers";

test("a file can be attached to a task, downloaded and removed", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/tasks");
  await page.locator("tbody tr").first().click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText("Attachments")).toBeVisible();

  // Upload through the (visually hidden) file input.
  await sheet.getByLabel("Attach files").setInputFiles({ name: "meeting notes.txt", mimeType: "text/plain", buffer: Buffer.from("Ship on Thursday.") });
  await expect(page.getByText("“meeting notes.txt” attached")).toBeVisible();
  await expect(sheet.getByRole("link", { name: "meeting notes.txt", exact: true })).toBeVisible();

  // Downloads with its original name and content.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    sheet.getByRole("link", { name: "Download meeting notes.txt" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("meeting notes.txt");
  const body = await download.createReadStream().then(async (s) => {
    const chunks: Buffer[] = [];
    for await (const c of s) chunks.push(c as Buffer);
    return Buffer.concat(chunks).toString();
  });
  expect(body).toBe("Ship on Thursday.");

  page.once("dialog", (d) => d.accept());
  await sheet.getByRole("button", { name: "Remove meeting notes.txt" }).click();
  await expect(sheet.getByText("No files yet.")).toBeVisible();
});

test("files over 10 MB are refused before uploading", async ({ page }) => {
  await signIn(page, ADMIN);
  await page.goto("/tasks");
  await page.locator("tbody tr").first().click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Attach files").setInputFiles({ name: "huge.bin", mimeType: "application/octet-stream", buffer: Buffer.alloc(11 * 1024 * 1024) });
  await expect(page.getByText("“huge.bin” is too big. The limit is 10 MB.")).toBeVisible();
  await expect(sheet.getByRole("link", { name: "huge.bin", exact: true })).toHaveCount(0);
});
