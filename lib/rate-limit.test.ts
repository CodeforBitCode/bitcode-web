import { afterEach, describe, expect, it, vi } from "vitest";
import { limitedResponse } from "./rate-limit";

describe("distributed request policies", () => {
  const request = new Request("https://example.org", { method: "POST" });
  afterEach(() => vi.restoreAllMocks());
  it.each([["login", 10, 60], ["enquiry", 5, 600], ["forgot", 10, 900], ["reset", 20, 900], ["change", 15, 900]] as const)(
    "enforces %s and exposes the remaining window",
    async (endpoint, limit, seconds) => {
      const send = vi.fn(async () => new Response("ok"));
      const count = vi.fn().mockResolvedValueOnce({ hits: limit, retry: 12 })
        .mockResolvedValueOnce({ hits: limit + 1, retry: 11 });
      expect((await limitedResponse(request, endpoint, send, count)).status).toBe(200);
      const rejected = await limitedResponse(request, endpoint, send, count);
      expect(count).toHaveBeenCalledWith(expect.stringMatching(/^[a-f0-9]{64}$/), seconds);
      expect(rejected.status).toBe(429);
      expect(rejected.headers.get("retry-after")).toBe("11");
      expect(send).toHaveBeenCalledTimes(1);
    },
  );
  it("fails closed without leaking upstream errors", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const send = vi.fn();
    const response = await limitedResponse(request, "login", send, vi.fn().mockRejectedValue(new Error("secret")));
    expect(response.status).toBe(503);
    expect(send).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });
});
