import { expect, test } from "./browser";
import { learningPathTitles, siteConfig } from "../data/site";

// No real leads or sign-in attempts. Hold the response until pending state is verified.
for (const status of [201, 429, 503]) {
  test("enquiry response " + status, async ({ page }) => {
    const submissions: unknown[] = [];
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    await page.route("**/api/enquiries", async route => {
      submissions.push(route.request().postDataJSON());
      await pending;
      await route.fulfill({ status, json: { success: status === 201 } });
    });
    await page.goto("/contact", { waitUntil: "networkidle" });
    const form = page.locator('form[action="/api/enquiries"]');
    const submit = form.getByRole("button");
    await submit.click();
    await expect(form.locator("input:invalid").first()).toBeVisible();
    await form.getByLabel(/^Name/).fill("QA Learner");
    await form.getByLabel(/^Email/).fill("qa@example.com");
    const phone = form.getByLabel(/phone/i);
    await phone.fill("bad-number");
    await form.getByLabel(/student age/i).fill("Class 9");
    await form.getByRole("combobox").selectOption(learningPathTitles[0]);
    await form.getByLabel(/^Message/).fill("Please explain this learning path.");
    await submit.click();
    expect(await phone.evaluate(input => (input as HTMLInputElement).validity.patternMismatch)).toBe(true);
    expect(submissions).toHaveLength(0);
    await phone.fill("+91 90000 00000");
    await submit.dblclick();
    await expect(submit).toBeDisabled();
    release();
    const result = form.getByRole("status");
    await expect(result).toContainText(status === 201 ? /has been saved/i : /could not save/i);
    expect(submissions).toEqual([expect.objectContaining({ learningPathInterest: learningPathTitles[0] })]);
    await expect(result.locator('a[href^="mailto:' + siteConfig.email + '"]')).toBeVisible();
    await expect(result.locator('a[href^="https://wa.me/' + siteConfig.phoneRaw + '"]')).toBeVisible();
    if (status === 201) {
      await expect(submit).toBeDisabled();
      await phone.fill("+91 90000 00001");
    }
    await expect(submit).toBeEnabled();
  });
}

test("enquiries fail safely when the rate limit store is offline", async ({ request, baseURL }) => {
  // The Playwright server runs with DATABASE_URL empty.
  const response = await request.post("/api/enquiries", {
    headers: { Origin: baseURL! }, data: {},
  });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(response.headers()["retry-after"]).toBe("30");
  expect(await response.json()).toEqual({ success: false, code: "SERVICE_UNAVAILABLE" });
});

test("staff routes require a session and rejected login is announced", async ({ page, request }) => {
  expect((await request.get("/api/admin/enquiries")).status()).toBe(401);
  await page.route("**/api/admin/login", route => route.fulfill({ status: 401, json: {} }));
  await page.goto("/admin/enquiries");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.getByLabel("Email", { exact: true }).fill("qa@example.com");
  await page.getByLabel("Password").fill("mock-only-example");
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page.locator("form").getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/login/);
});

test("business and financial routes require a staff session", async ({ page, request }) => {
  const response = await request.post("/api/admin/business", { data: {} });
  expect(response.status()).toBe(401);
  expect(response.headers()["cache-control"]).toContain("no-store");
  for (const path of ["/admin", "/admin/students", "/admin/past", "/admin/analytics"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login/);
  }
});
