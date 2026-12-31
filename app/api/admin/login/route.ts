import { limitedResponse } from "@/lib/rate-limit";
import { privateResponse } from "@/lib/security/http";
import { handleLoginPost } from "@/lib/auth/login-handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return limitedResponse(request, "login", () =>
    privateResponse(async () => handleLoginPost(request)),
  );
}
