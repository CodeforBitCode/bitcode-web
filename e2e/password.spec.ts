import { expect, test } from "./browser";

test.use({ trace: "off" });

test("staff password recovery fits the viewport and keeps the link secret out of URLs", async ({ page }) => {
  const fragment = "a".repeat(43);
  let sent = false;
  await page.route("**/api/admin/forgot-password", route => route.fulfill({ status: 202, json: { success: true } }));
  await page.route("**/api/admin/reset-password", route => {
    sent = route.request().postDataJSON().token === fragment && !route.request().url().includes(fragment);
    return route.fulfill({ status: 200, json: { success: true } });
  });
  await page.goto("/admin/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await page.waitForLoadState("networkidle");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel("Email", { exact: true }).fill("staff@example.com");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.locator(".admin-login-card [role=status]")).toContainText("15 minutes");
  await page.goto("/admin/reset-password#" + fragment);
  await expect(page).toHaveURL(/\/admin\/reset-password$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel("New password", { exact: true }).fill("example fixture only");
  const confirm = page.getByLabel("Confirm new password");
  await confirm.fill("different fixture");
  const submit = page.getByRole("button", { name: "Reset password" });
  await submit.click();
  await expect(page.locator(".admin-form-error")).toContainText("do not match");
  await confirm.fill("example fixture only");
  await submit.click();
  await expect(page.locator(".admin-login-card [role=status]")).toContainText("signed out");
  expect(sent).toBe(true);
  await page.goto("/admin/settings");
  await expect(page).toHaveURL(/\/admin\/login$/);
});
