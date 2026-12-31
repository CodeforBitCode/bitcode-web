import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/enquiries/route";

const { execute, persist } = vi.hoisted(() => ({
  execute: vi.fn(),
  persist: vi.fn(),
}));

vi.mock("@/lib/db", () => ({ getDb: () => ({ execute }) }));
vi.mock("./repository", () => ({ saveEnquiry: persist }));

describe("enquiry API before persistence", () => {
  const origin = "https://example.org";

  it.each([
    [undefined, 1, 403, "INVALID_ORIGIN"],
    ["https://other.example", 1, 403, "INVALID_ORIGIN"],
    [origin, 1, 422, "INVALID_ENQUIRY"],
    [origin, 6, 429, "RATE_LIMITED"],
  ] as const)("origin %s, hit %i returns %i", async (source, hits, status, code) => {
    execute.mockResolvedValueOnce({ rows: [{ hits, retry: 12 }] });
    const headers = new Headers({ "Content-Type": "application/json" });
    if (source) headers.set("Origin", source);
    const request = new Request(origin + "/api/enquiries", {
      method: "POST",
      headers,
      body: "{}",
    });

    const response = await POST(request);
    expect(response.status).toBe(status);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    await expect(response.json()).resolves.toMatchObject({ success: false, code });
    expect(persist).not.toHaveBeenCalled();
  });
});
