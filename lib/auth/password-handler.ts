import { after } from "next/server";
import { z } from "zod/v4";
import { allowPasswordAttempt, limitedResponse } from "@/lib/rate-limit";
import { privateResponse, readJson } from "@/lib/security/http";
import { authorizeApiRequest } from "./api-authorization";
import { clearSessionCookie } from "./cookies";
import { isSameOriginRequest } from "./http";
import { hashPassword, verifyPassword } from "./password";
import { drainAlerts } from "./password-alerts";
import { mailConfiguration, mailFailure, sendPasswordMail } from "./password-mail";
import { issueReset, resetOwner, rotatePassword } from "./password-repository";
import { authenticationRepository } from "./repository";
import { createSessionToken, hashSessionToken } from "./tokens";
import { newPasswordSchema } from "./new-password";
import { emailSchema, passwordSchema } from "./validation";

const forgot = z.strictObject({ email: emailSchema });
const reset = z.strictObject({ token: z.string().regex(/^[\w-]{43}$/), password: newPasswordSchema });
const change = z.strictObject({ current: passwordSchema, password: newPasswordSchema });
type Action = "forgot" | "reset" | "change";

function reject(status: number) {
  return Response.json({ success: false }, { status });
}

function schedule(task: () => Promise<void>) {
  after(async () => {
    try {
      await task();
    } catch (error) {
      // Transport and database errors can contain sensitive parameters.
      mailFailure("password_task_failed", error);
    }
  });
}

async function processPassword(request: Request, action: Action) {
  const body = await readJson(request, 4096);
  if (!body.ok) return body.response;

  if (action === "forgot") {
    const mail = mailConfiguration();
    if (!mail) return reject(503);
    const parsed = forgot.safeParse(body.data);
    if (!parsed.success) return reject(400);
    const { email } = parsed.data;
    // No account-dependent work on the response path.
    schedule(async () => {
      if (!await allowPasswordAttempt("forgot", email)) return;
      const token = createSessionToken();
      const recipient = await issueReset(email, hashSessionToken(token));
      if (recipient) await sendPasswordMail(mail, recipient, { kind: "reset", token });
    });
    return Response.json({ success: true }, { status: 202 });
  }

  let email: string;
  let changed: boolean;
  if (action === "reset") {
    const parsed = reset.safeParse(body.data);
    if (!parsed.success) return reject(parsed.error.issues.some(issue => issue.path[0] === "token") ? 400 : 422);
    const digest = hashSessionToken(parsed.data.token);
    const owner = await resetOwner(digest);
    if (!owner || !await allowPasswordAttempt("reset", owner.id)) return reject(400);
    email = owner.email;
    changed = await rotatePassword(owner.id, email, await hashPassword(parsed.data.password), { digest });
  } else {
    const auth = await authorizeApiRequest(request, "admin:access");
    if (auth.kind !== "authorized") return reject(403);
    const parsed = change.safeParse(body.data);
    if (!parsed.success) return reject(422);
    const { userId, tokenHash } = auth.session;
    email = auth.session.email;
    if (!await allowPasswordAttempt("change", userId)) return reject(429);
    const account = await authenticationRepository.findCredentialByEmail(email.toLowerCase());
    if (!account || account.userId !== userId || account.status !== "active" ||
        !await verifyPassword(parsed.data.current, account.passwordHash)) return reject(400);
    if (parsed.data.current === parsed.data.password) return reject(422);
    changed = await rotatePassword(userId, email, await hashPassword(parsed.data.password), {
      verifiedHash: account.passwordHash, sessionHash: tokenHash,
    });
  }
  if (!changed) return reject(400);
  schedule(drainAlerts);
  return Response.json({ success: true }, { headers: { "Set-Cookie": clearSessionCookie() } });
}

export function passwordPost(request: Request, action: Action) {
  return privateResponse(async () => {
    if (!isSameOriginRequest(request)) return reject(403);
    return limitedResponse(request, action, () => processPassword(request, action));
  });
}
