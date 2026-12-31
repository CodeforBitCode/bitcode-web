const publicKeys = Object.keys(process.env).filter((key) => key.startsWith("NEXT_PUBLIC_"));
if (publicKeys.some((key) => key !== "NEXT_PUBLIC_SITE_URL" && !/^NEXT_PUBLIC_VERCEL_(URL|ENV|TARGET_ENV|PROJECT_PRODUCTION_URL|BRANCH_URL|REGION|GIT_[A-Z_]+)$/.test(key))) {
  throw new Error("Unexpected public environment variable. Review before exposing it.");
}
const canonical = process.env.NEXT_PUBLIC_SITE_URL;
if (canonical && !/^https?:\/\/[a-z0-9.-]+(:[0-9]+)?\/?$/i.test(canonical)) {
  throw new Error("Expected a public site origin without credentials, path or query.");
}

import type { NextConfig } from "next";

const scriptSource =
  process.env.NODE_ENV === "development"
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "connect-src 'self'",
  "font-src 'self'",
  "form-action 'self' mailto:",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "img-src 'self' data: blob:",
  "object-src 'none'",
  scriptSource,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
];

const nextConfig: NextConfig = {
  serverExternalPackages: ["@node-rs/argon2"],
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      {
        source: "/(bitcode-logo.webp|icon.png|apple-touch-icon.png|og.jpg)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
