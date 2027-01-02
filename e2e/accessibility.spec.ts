import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { footerItems } from "../data/site";

for (const { href } of [...footerItems, { href: "/admin/login" }, { href: "/admin/forgot-password" }, { href: "/admin/reset-password" }]) {
  test("accessibility " + href, async ({ page }) => {
    await page.goto(href);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(violations.map(({ id, nodes }) => ({
      id, examples: nodes.slice(0, 3).map(n => [n.target, n.failureSummary]),
    }))).toEqual([]);
  });
}
