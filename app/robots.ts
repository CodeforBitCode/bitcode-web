import type { MetadataRoute } from "next";
import { siteUrl } from "@/data/site-url";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/mcp", "/api/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
