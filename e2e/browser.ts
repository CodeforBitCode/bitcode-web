import { test as base } from "@playwright/test";

// WebKit upgrades even loopback HTTP assets to HTTPS. Keep all other CSP
// directives and production responses intact on the local HTTP test server.
export const test = base.extend({
  page: async ({ page, browserName, baseURL }, runTest) => {
    if (browserName === "webkit" && baseURL?.startsWith("http://127.0.0.1:")) {
      await page.route(baseURL + "/**", async route => {
        if (route.request().resourceType() !== "document") return route.fallback();
        const response = await route.fetch({ maxRedirects: 0 });
        const headers = response.headers();
        const csp = headers["content-security-policy"];
        if (csp) headers["content-security-policy"] = csp.replace("upgrade-insecure-requests", "");
        await route.fulfill({ response, headers });
      });
    }
    await runTest(page);
  },
});
export { expect } from "@playwright/test";
