/** Server settings, read from environment variables (see .env.example). */
export const config = {
  /** Sample data, demo accounts on the sign-in screen and "Restore demo data". */
  demoMode: process.env.PLANO_DEMO !== "false",
  admin: {
    name: process.env.PLANO_ADMIN_NAME || "Admin",
    email: (process.env.PLANO_ADMIN_EMAIL || "").trim().toLowerCase(),
    password: process.env.PLANO_ADMIN_PASSWORD || "",
  },
  /** Public address of the app, used in notification emails. */
  appUrl: (process.env.PLANO_APP_URL || "http://localhost:3000").replace(/\/$/, ""),
  sessionDays: 30,
  resetLinkMinutes: 60,
  /** Failed sign-ins allowed per email + IP before a pause. */
  loginAttempts: 5,
  loginLockMinutes: 15,
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "Plano <no-reply@example.com>",
  },
};

export const SESSION_COOKIE = "plano_session";
