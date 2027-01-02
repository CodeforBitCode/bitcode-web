import { afterEach, expect, it, vi } from "vitest";
import { proveMailbox } from "./operator-input";

const send = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/password-mail", () => ({ mailConfiguration: () => ({}), sendPasswordMail: send }));
afterEach(() => {
  vi.useRealTimers();
  send.mockReset();
});

it("requires a fresh in-memory challenge for each mailbox proof", async () => {
  vi.useFakeTimers();
  const email = "test@example.org";
  let value = "";
  send.mockImplementation((_mail, to, message) => {
    expect(to).toBe(email);
    value = message.code;
  });
  await proveMailbox(email, async () => value);
  const previous = value;
  await expect(proveMailbox(email, async () => previous)).rejects.toThrow();
  await expect(proveMailbox(email, async () => {
    vi.advanceTimersByTime(600_000);
    return value;
  })).rejects.toThrow();
});
