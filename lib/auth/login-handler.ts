import { readJson } from "@/lib/security/http";
import { DatabaseConfigurationError } from "@/lib/db";
import { authenticateCredentials } from "./authentication";
import { createSessionCookie } from "./cookies";
import { isSameOriginRequest } from "./http";
import { authenticationRepository } from "./repository";
import { loginSchema } from "./validation";

const maxLoginRequestBytes = 4 * 1024;

type Authenticate = typeof authenticateCredentials;

function errorResponse(status: number, code: string, message: string) {
  return Response.json({ success: false, code, message }, { status });
}

export async function handleLoginPost(
  request: Request,
  authenticate: Authenticate = (credentials, _repository, now) =>
    authenticateCredentials(credentials, authenticationRepository, now),
) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "INVALID_ORIGIN", "The request was rejected.");
  }
  const body = await readJson(request, maxLoginRequestBytes);
  if (!body.ok) return body.response;

  const parsed = loginSchema.safeParse(body.data);
  if (!parsed.success) {
    return errorResponse(
      401,
      "INVALID_CREDENTIALS",
      "The email or password is incorrect.",
    );
  }

  try {
    const result = await authenticate(
      parsed.data,
      authenticationRepository,
      new Date(),
    );
    if (!result.ok) {
      return errorResponse(
        401,
        "INVALID_CREDENTIALS",
        "The email or password is incorrect.",
      );
    }

    return Response.json(
      { success: true },
      {
        headers: { "Set-Cookie": createSessionCookie(result.token, result.expiresAt) },
      },
    );
  } catch (error) {
    if (!(error instanceof DatabaseConfigurationError)) {
      console.error(
        JSON.stringify({
          level: "error",
          service: "bitcode-auth",
          event: "login_failed",
        }),
      );
    }
    return errorResponse(
      503,
      "LOGIN_UNAVAILABLE",
      "Login is temporarily unavailable.",
    );
  }
}
