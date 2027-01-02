import { defineConfig } from "@playwright/test";

const baseURL = "http://localhost:3419";
export default defineConfig({
  testDir: "./e2e",
  workers: process.env.CI ? 3 : 2,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL, reducedMotion: "reduce", trace: "retain-on-failure" },
  projects: (["chromium", "firefox", "webkit"] as const).flatMap(browserName =>
    [false, true].map(mobile => ({
      name: browserName + (mobile ? "-mobile" : ""),
      testIgnore: browserName === "chromium" ? [] : ["**/accessibility.spec.ts"],
      use: {
        browserName,
        channel: browserName === "chromium" ? process.env.CHROMIUM_CHANNEL : undefined,
        viewport: mobile ? { width: 360, height: 800 } : { width: 1440, height: 900 },
        hasTouch: mobile,
      },
    })),
  ),
  webServer: {
    command: "npm run start -- -H localhost -p 3419",
    url: baseURL,
    env: { DATABASE_URL: "" },
    reuseExistingServer: false,
  },
});
