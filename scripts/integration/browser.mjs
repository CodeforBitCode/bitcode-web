import assert from "node:assert/strict";
import http from "node:http";
import { randomBytes } from "node:crypto";
import next from "next";
import { chromium } from "playwright";

// Use the production Next build, real forms, actual route handlers and a
// restricted database login. Only the mail transport and Neon wire are local.
export async function exerciseBrowser(client, mailbox) {
  const port = 35671;
  const origin = "http://localhost:" + port;
  const app = next({ dev: false, hostname: "localhost", port });
  await app.prepare();
  const server = http.createServer(app.getRequestHandler());
  await new Promise(resolve => server.listen(port, "localhost", resolve));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 }, reducedMotion: "reduce" });
    page.setDefaultTimeout(10000);
    let leaked = false;
    page.on("request", request => {
      if (mailbox.token && [request.url(), JSON.stringify(request.headers())].some(s => s.includes(mailbox.token))) leaked = true;
    });
    const form = page.locator(".admin-login-form");
    const fill = (name, value) => form.locator('[name="' + name + '"]').fill(value);
    async function submit(action, expected) {
      const result = page.waitForResponse(response => response.url() === origin + "/api/admin/" + action);
      await form.locator("button").click();
      assert.equal((await result).status(), expected);
    }
    const password = randomBytes(24).toString("hex");
    const replacement = randomBytes(24).toString("hex");
    await page.goto(origin + "/admin/forgot-password", { waitUntil: "networkidle" });
    await fill("email", "staff@example.org");
    await submit("forgot-password", 202);
    await waitFor(() => mailbox.token);
    await page.goto(origin + "/admin/reset-password#" + mailbox.token, { waitUntil: "networkidle" });
    assert(!page.url().includes("#"));
    await fill("password", password);
    await fill("confirm", password);
    await submit("reset-password", 200);
    await waitFor(() => mailbox.alerts === 1);
    assert(!leaked);
    await page.goto(origin + "/admin/login", { waitUntil: "networkidle" });
    await fill("email", "staff@example.org");
    await fill("password", password);
    await submit("login", 200);
    await page.goto(origin + "/admin/settings", { waitUntil: "networkidle" });
    await fill("current", password);
    await fill("password", replacement);
    await fill("confirm", replacement);
    mailbox.fail = true;
    await submit("change-password", 200);
    await waitFor(() => mailbox.alerts === 2);
    assert(!(await page.context().cookies()).some(c => c.name === "bitcode_admin_session"));
    const cron = origin + "/api/internal/password-alerts";
    assert.equal((await page.request.get(cron)).status(), 401);
    const options = { headers: { authorization: "Bearer " + process.env.CRON_SECRET } };
    const due = () => client.query("update password_alerts set due_at=now()");
    for (let i = 0; i < 4; i++) {
      await due();
      assert.equal((await page.request.get(cron, options)).status(), 204);
    }
    assert.equal(mailbox.alerts, 5);
    assert.equal((await client.query("select attempts from password_alerts")).rows[0].attempts, 4);
    console.log("Browser, authentication, provider outage, bounded retries and cron authentication passed.");
  } finally {
    await browser.close();
    server.closeAllConnections();
    server.close();
    await app.close();
  }
}

async function waitFor(condition) {
  for (let i = 0; i < 100; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error("Mail timeout");
}
