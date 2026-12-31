import { expect, it, vi } from "vitest";
import { handleEnquiryPost } from "@/lib/enquiries/handler";
import { privateResponse, readJson } from "./http";

it("rejects cross-origin form submissions before persistence", async () => {
  const persist = vi.fn();
  const response = await handleEnquiryPost(new Request("https://example.com/api/enquiries", {
    method: "POST", headers: { Origin: "https://other.example" },
  }), persist);
  expect(response.status).toBe(403);
  expect(persist).not.toHaveBeenCalled();
});

it("limits actual bytes independently of declared length and rejects JSON lookalikes", async () => {
  for (const [type, status] of [["application/json", 413], ["application/jsonp", 415]] as const) {
    const result = await readJson(new Request("https://example.com", {
      method: "POST", headers: { "Content-Type": type, "Content-Length": "1" }, body: "123",
    }), 2);
    expect(!result.ok && result.response.status).toBe(status);
  }
});

it("does not disclose or cache service errors", async () => {
  const response = await privateResponse(async () => { throw new Error("internal"); });
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.text()).not.toContain("internal");
});
