import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { passwordPost } from "./password-handler";
import { hashPassword } from "./password";
import { hashSessionToken } from "./tokens";

const mock = vi.hoisted(() => ({
  tasks: [] as (() => Promise<void>)[],
  account: vi.fn(), issueReset: vi.fn(), resetOwner: vi.fn(), rotatePassword: vi.fn(),
  drainAlerts: vi.fn(), authorize: vi.fn(), credential: vi.fn(), transport: vi.fn(),
}));
vi.mock("next/server", () => ({ after: (task: () => Promise<void>) => mock.tasks.push(task) }));
vi.mock("@/lib/rate-limit", () => ({
  allowPasswordAttempt: mock.account,
  limitedResponse: (_: Request, __: string, run: () => Promise<Response>) => run(),
}));
vi.mock("./password-alerts", () => mock);
vi.mock("./password-repository", () => mock);
vi.mock("./api-authorization", () => ({ authorizeApiRequest: mock.authorize }));
vi.mock("./repository", () => ({ authenticationRepository: { findCredentialByEmail: mock.credential } }));

const origin = "https://example.org";
const email = "staff@example.org";
const password = "a test passphrase";
const token = "x".repeat(43);

function post(action: Parameters<typeof passwordPost>[1], data: unknown, source = origin) {
  return passwordPost(new Request(origin, {
    method: "POST", headers: { Origin: source, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }), action);
}

beforeEach(() => {
  vi.resetAllMocks();
  mock.tasks.length = 0;
  vi.stubEnv("PASSWORD_ORIGIN", origin);
  vi.stubEnv("PASSWORD_MAIL_PROVIDER", "resend");
  vi.stubEnv("RESEND_API_KEY", "fixture");
  vi.stubEnv("PASSWORD_MAIL_FROM", "no-reply@example.org");
  vi.stubGlobal("fetch", mock.transport.mockResolvedValue({ ok: true }));
  mock.account.mockResolvedValue(true);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it.each(["forgot", "reset", "change"] as const)("rejects cross-site %s", async action => {
  expect((await post(action, {}, "https://evil.example")).status).toBe(403);
  expect(mock.tasks).toHaveLength(0);
});

it("fails closed without a known HTTPS link origin", async () => {
  vi.stubEnv("PASSWORD_ORIGIN", "http://example.org");
  expect((await post("forgot", { email })).status).toBe(503);
  expect(mock.tasks).toHaveLength(0);
});

it("responds identically before account lookup and only sends a hashed-at-rest link for eligible users", async () => {
  mock.issueReset.mockResolvedValueOnce(email).mockResolvedValueOnce(undefined);
  mock.account.mockResolvedValueOnce(true).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  for (const address of [email.toUpperCase(), "unknown@example.org", email]) {
    const response = await post("forgot", { email: address });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ success: true });
    expect(response.headers.get("cache-control")).toContain("no-store");
  }
  expect(mock.issueReset).not.toHaveBeenCalled();
  for (const task of mock.tasks) await task();
  expect(mock.issueReset).toHaveBeenCalledTimes(2);
  expect(mock.transport).toHaveBeenCalledTimes(1);
  const message = JSON.parse(mock.transport.mock.calls[0][1].body);
  const secret = message.text.split(origin + "/admin/reset-password#")[1].split("\n")[0];
  expect(Buffer.from(secret, "base64url").length).toBe(32);
  expect(mock.issueReset.mock.calls[0]).toEqual([email, hashSessionToken(secret)]);
});

it("does not consume on validation failure or notify on replay", async () => {
  const data = { token, password };
  expect((await post("reset", { ...data, password: "short" })).status).toBe(422);
  expect(mock.resetOwner).not.toHaveBeenCalled();
  mock.resetOwner.mockResolvedValue({ id: "1", email });
  mock.rotatePassword.mockResolvedValue(false);
  expect((await post("reset", data)).status).toBe(400);
  expect(mock.tasks).toHaveLength(0);
});

it.each(["reset", "change"] as const)("notifies only after %s and clears the session", async action => {
  mock.resetOwner.mockResolvedValue({ id: "1", email });
  mock.authorize.mockResolvedValue({ kind: "authorized", session: { userId: "1", email, tokenHash: "session" } });
  mock.credential.mockResolvedValue({ userId: "1", status: "active", passwordHash: await hashPassword(password) });
  mock.rotatePassword.mockResolvedValue(true);
  const data = action === "reset" ? { token, password } : { current: password, password: "different passphrase" };
  if (action === "change") {
    expect((await post(action, { ...data, current: "incorrect passphrase" })).status).toBe(400);
    expect(mock.rotatePassword).not.toHaveBeenCalled();
  }
  vi.stubEnv("PASSWORD_MAIL_PROVIDER", undefined);
  const response = await post(action, data);
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(mock.rotatePassword.mock.calls[0][2].startsWith("$argon2id$")).toBe(true);
  expect(mock.tasks).toHaveLength(1);
  await mock.tasks[0]();
  expect(mock.drainAlerts).toHaveBeenCalledTimes(1);
});
