const configuredUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://bitcode-web.vercel.app");

export const siteUrl = configuredUrl.replace(/\/+$/, "");
