import { after } from "next/server";
import { drainAlerts } from "@/lib/auth/password-alerts";
import { limitedResponse } from "@/lib/rate-limit";
import { privateResponse } from "@/lib/security/http";
import { handleLoginPost } from "@/lib/auth/login-handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const response = await limitedResponse(request, "login", () =>
    privateResponse(async () => handleLoginPost(request)),
  );
  if (response.ok) {
    after(async () => {
      try {
        await drainAlerts();
      } catch {
        console.error("password_alert_worker_failed");
      }
    });
  }
  return response;
}
