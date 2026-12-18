import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: a real browser against the real Laravel API and Next.js app.
 * They use their own ports and database (backend/database/e2e.sqlite), so they never touch your data
 * and can run while `npm run dev` and `php artisan serve` are running.
 */
const API_PORT = 8100;
const APP_PORT = 3100;
const backendDir = path.resolve(__dirname, "../backend");
/** Emails the test API "sends" (same path as MAIL_LOG in e2e/helpers.ts). */
const MAIL_LOG = path.join(backendDir, "storage", "logs", "mail-e2e.log");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1, // the tests share one database
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      // Fresh demo data, then PHP's built-in server (it keeps these environment variables, unlike `artisan serve`).
      command: `php artisan migrate:fresh --seed --force && cd public && php -d upload_max_filesize=12M -d post_max_size=14M -S 127.0.0.1:${API_PORT} ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`,
      cwd: backendDir,
      url: `http://127.0.0.1:${API_PORT}/up`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DB_CONNECTION: "sqlite",
        DB_DATABASE: path.join(backendDir, "database", "e2e.sqlite"),
        SANCTUM_STATEFUL_DOMAINS: `localhost:${APP_PORT}`,
        APP_ENV: "local",
        // Links in emails point at the test app; emails are written to this file (see e2e/password-reset.spec.ts).
        FRONTEND_URL: `http://localhost:${APP_PORT}`,
        MAIL_MAILER: "log",
        MAIL_LOG_CHANNEL: "mail",
        MAIL_LOG_PATH: MAIL_LOG,
      },
    },
    {
      command: `npx next dev -p ${APP_PORT}`,
      url: `http://localhost:${APP_PORT}/login`,
      reuseExistingServer: false,
      timeout: 180_000,
      env: { BACKEND_URL: `http://127.0.0.1:${API_PORT}`, NEXT_DIST_DIR: ".next-e2e" },
    },
  ],
});
