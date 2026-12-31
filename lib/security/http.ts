export function isJson(request: Request) {
  return request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
}

export async function limitRequestBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) return null;
  if (!request.body) return request;
  const reader = request.body.getReader();
  const buffer = new Uint8Array(limit);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > limit) {
        void reader.cancel().catch(() => {});
        return null;
      }
      buffer.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
  return new Request(request.url, {
    method: request.method,
    headers: request.headers,
    body: buffer.subarray(0, offset),
    signal: request.signal,
  });
}

export async function readJson(request: Request, limit: number) {
  function reject(status: number, code: string, message: string) {
    return { ok: false as const, response: Response.json({ success: false, code, message }, { status }) };
  }
  if (!isJson(request)) return reject(415, "UNSUPPORTED_MEDIA_TYPE", "JSON is required.");
  try {
    const bounded = await limitRequestBody(request, limit);
    if (!bounded) return reject(413, "REQUEST_TOO_LARGE", "Request body is too large.");
    const text = new TextDecoder("utf-8", { fatal: true }).decode(await bounded.arrayBuffer());
    return { ok: true as const, data: JSON.parse(text) as unknown };
  } catch {
    return reject(400, "INVALID_JSON", "The request is invalid.");
  }
}

export async function privateResponse(handler: () => Promise<Response>) {
  let response: Response;
  try {
    response = await handler();
  } catch {
    response = Response.json({ success: false, code: "SERVICE_UNAVAILABLE" }, { status: 503 });
  }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
