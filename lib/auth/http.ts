export function isSameOriginRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  return (!site || site === "same-origin") &&
    request.headers.get("origin") === new URL(request.url).origin;
}
