import { expect, test } from "./browser";
import { footerItems, learningPathTitles, siteConfig } from "../data/site";
import { siteUrl } from "../data/site-url";

const routes = footerItems.map(item => item.href);
for (const path of routes) {
  test("public page " + path, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", msg => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("main h1")).toHaveCount(1);
    await expect(page.locator("main h1")).toBeVisible();
    if (path === "/") {
      await expect(page.locator("main")).not.toContainText(/Founder.s note|Before you\s*begin/i);
      await expect(page.getByRole("link", { name: "Help me choose" })).toBeVisible();
    }
    const canonical = new URL(path, siteUrl).href.replace(/\/$/, "");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", canonical);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", await page.title());
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{50,}/);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    const links = await page.locator("a[href]").evaluateAll(list =>
      list.map(a => (a as HTMLAnchorElement).href));
    for (const href of new Set(links)) {
      const url = new URL(href);
      if (url.origin === new URL(page.url()).origin) {
        expect(routes, href).toContain(url.pathname);
        if (url.hash) {
          const target = url.pathname === path ? page : await page.context().newPage();
          if (target !== page) await target.goto(url.pathname);
          expect(await target.evaluate(id => !!document.getElementById(id),
            decodeURIComponent(url.hash.slice(1))), href).toBe(true);
          if (target !== page) await target.close();
        }
      } else {
        expect(["mailto:", "tel:", "https:"]).toContain(url.protocol);
      }
    }
    expect(links).toContain("tel:+" + siteConfig.phoneRaw);
    expect(links).toContain("mailto:" + siteConfig.email);
    if (path === "/contact" || path === "/links") {
      expect(links.some(link => link.startsWith("https://wa.me/" + siteConfig.phoneRaw + "?text="))).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}

test("keyboard navigation and course enquiry", async ({ page, browserName }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  // WebKit may skip links when full keyboard access is disabled.
  if (browserName === "webkit") await page.getByRole("link", { name: /skip to content/i }).focus();
  else await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: /skip to content/i })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  const menu = page.getByRole("button", { name: /open menu/i });
  const mobile = await menu.isVisible();
  const courses = page.getByRole("navigation", { name: mobile ? /mobile/i : /main/i })
    .getByRole("link", { name: "Courses", exact: true });
  if (mobile) {
    await menu.press("Enter");
    await expect(courses).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeFocused();
    await menu.press("Enter");
  }
  await courses.press("Enter");
  const course = learningPathTitles[0];
  const trigger = page.getByRole("button", { name: new RegExp(course) });
  await trigger.press("Space");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("region", { name: new RegExp(course) }).getByRole("link", { name: /discuss this path/i }).press("Enter");
  await expect(page.getByRole("combobox")).toHaveValue(course);
});

test("crawl files, social image and course data", async ({ request, page }) => {
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  const xml = await sitemap.text();
  for (const path of routes) expect(xml).toContain("<loc>" + new URL(path, siteUrl).href + "</loc>");
  expect(xml).not.toContain("/admin");
  expect(await (await request.get("/robots.txt")).text()).toContain("Sitemap: " + siteUrl + "/sitemap.xml");
  const response = await page.goto("/courses");
  const html = await response!.text();
  const data = (await page.locator('script[type="application/ld+json"]').allTextContents())
    .flatMap(s => JSON.parse(s));
  const org = data.find(item => item["@type"] === "EducationalOrganization");
  expect(org.telephone).toBe("+" + siteConfig.phoneRaw);
  for (const name of learningPathTitles) {
    expect(html).toContain(name.replaceAll("&", "&amp;"));
    expect(data.find(item => item["@type"] === "Course" && item.name === name)?.provider["@id"]).toBe(org["@id"]);
  }
  const image = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await request.get(new URL(image!).pathname)).headers()["content-type"]).toMatch(/^image\//);
});

test("Arcade hints, three solutions and replay", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const game = page.getByRole("region", { name: /coding challenge/i });
  await game.getByRole("button", { name: /show hint/i }).click();
  await expect(game.getByRole("status")).not.toBeEmpty();
  for (const answer of ["4", "2", "3"]) {
    await game.getByRole("textbox").fill(answer);
    await game.getByRole("button", { name: /run code/i }).click();
    await expect(game.getByRole("status")).toContainText(/got it/i);
    await game.getByRole("button", { name: /next challenge|play again/i }).click();
  }
  await expect(game.getByRole("textbox")).toHaveValue("");
});

test("homepage demo and footer navigation", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const hero = page.locator(".signal-hero");
  await expect(hero.getByText("View courses")).toHaveCount(0);
  await expect(hero.getByRole("link")).toHaveCount(3);
  await expect(hero.locator(".signal-audience__arrow")).toHaveCount(0);
  const arcade = page.getByRole("region", { name: "BitCode coding challenge" });
  await arcade.getByRole("button", { name: "Try the demo" }).click();
  await expect(arcade.getByRole("textbox")).toBeFocused();
  await expect(page.getByRole("button", { name: /run code/i })).toBeInViewport();

  const footer = page.getByRole("contentinfo");
  await footer.scrollIntoViewIfNeeded();
  const links = footer.getByRole("navigation").getByRole("link");
  expect(await links.evaluateAll(items => items.map(a => a.getAttribute("href")))).toEqual(routes);
  const back = footer.getByRole("link", { name: "Back to top" });
  await back.click();
  await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
});
