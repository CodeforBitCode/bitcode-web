import { afterEach, expect, it, vi } from "vitest";
import { mailConfiguration, mailFailure, sendPasswordMail } from "./password-mail";
import { newPasswordSchema } from "./new-password";
import { loginSchema } from "./validation";

const smtp = vi.hoisted(() => ({
  sendMail: vi.fn(), close: vi.fn(), create: vi.fn(),
}));
vi.mock("nodemailer", () => ({ createTransport: smtp.create }));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("separates the new policy from legacy login", () => {
  const legacy = "a".repeat(12);
  expect(loginSchema.safeParse({ email: "a@example.org", password: legacy }).success).toBe(true);
  for (const weak of [legacy, "z".repeat(64), "password12345678", "123456789012345", "😀".repeat(8)]) {
    expect(newPasswordSchema.safeParse(weak).success).toBe(false);
  }
  expect(newPasswordSchema.safeParse("Three wild ponies!").success).toBe(true);
});

it("uses authenticated TLS for Gmail, closes the connection and sanitizes errors", async () => {
  vi.stubEnv("PASSWORD_MAIL_PROVIDER", "gmail");
  vi.stubEnv("PASSWORD_MAIL_FROM", "fixture@gmail.com");
  vi.stubEnv("PASSWORD_ORIGIN", "https://bitcode-web.vercel.app");
  vi.stubEnv("GMAIL_APP_PASSWORD", "x".repeat(16));
  smtp.create.mockReturnValue(smtp);
  smtp.sendMail.mockRejectedValue({ responseCode: 535, message: "private details" });
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await sendPasswordMail(mailConfiguration(), "recipient@example.org", { kind: "changed", eventId: "test" })
    .catch(error => mailFailure("failed", error, 1));
  expect(smtp.create).toHaveBeenCalledWith(expect.objectContaining({
    secure: true, host: "smtp.gmail.com", port: 465, logger: false, debug: false,
  }));
  expect(smtp.close).toHaveBeenCalledOnce();
  expect(log).toHaveBeenCalledWith(JSON.stringify({ event: "failed", attempt: 1, category: "rejected" }));
});

it("retries a transient response once using the same in-memory link", async () => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const transport = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 }).mockResolvedValue({ ok: true });
  vi.stubGlobal("fetch", transport);
  const promise = sendPasswordMail({
    provider: "resend", key: "fixture", origin: "https://example.org", from: "a@example.org",
  }, "b@example.org", { kind: "reset", token: "fixture" });
  await vi.runAllTimersAsync();
  await promise;
  expect(transport).toHaveBeenCalledTimes(2);
  expect(transport.mock.calls[0][1].body === transport.mock.calls[1][1].body).toBe(true);
});
