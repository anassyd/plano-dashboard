// Where the Laravel backend runs. Only the Next.js server talks to it: the browser calls /api on this site,
// so Laravel's session cookie is first-party and can be httpOnly (unreadable by page scripts).
const BACKEND_URL = (process.env.BACKEND_URL ?? "http://localhost:8000").replace(/\/$/, "");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The e2e tests run a second dev server next to yours, so they build into their own folder.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  async rewrites() {
    return [
      { source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` },
      { source: "/sanctum/:path*", destination: `${BACKEND_URL}/sanctum/:path*` },
    ];
  },
};

export default nextConfig;
