import type { NextConfig } from "next";

/**
 * Security headers applied to every response.
 * A strict Content-Security-Policy is intentionally deferred until Stage 10
 * (security audit) so that provider OAuth redirects and Supabase endpoints can
 * be enumerated precisely instead of guessed.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // SAMEORIGIN (not DENY) so the same-origin hosted preview can frame the app;
  // other origins still cannot.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

const devOrigin = process.env.ALLOWED_DEV_ORIGIN ?? "localhost:3000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Dev-only: allows the dev server to answer cross-origin HMR requests from a
  // hosted preview origin. Never affects production builds.
  allowedDevOrigins: [devOrigin],
  // A cloud preview proxy rewrites the host header, so Next's default
  // Server Action origin check rejects form posts. Allow the known origins
  // explicitly; this is an allowlist, never a wildcard.
  experimental: {
    serverActions: {
      allowedOrigins: [devOrigin, "localhost:3000"],
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
