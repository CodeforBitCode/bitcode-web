import { createTransport } from "nodemailer";
import { emailSchema } from "./validation";

type Transport =
  | { provider: "gmail"; from: string; appPassword: string }
  | { provider: "resend"; from: string; key: string };

export type Mail = Transport & { origin: string };
type Message =
  | { kind: "reset"; token: string }
  | { kind: "verification"; code: string }
  | { kind: "changed"; eventId: string };

export function mailConfiguration(): Mail | null {
  const { PASSWORD_ORIGIN: origin, PASSWORD_MAIL_PROVIDER: provider } = process.env;
  const sender = emailSchema.safeParse(process.env.PASSWORD_MAIL_FROM);
  if (!sender.success || !origin || !/^https:\/\/[a-z0-9.-]+$/.test(origin) ||
      !URL.canParse(origin) || new URL(origin).origin !== origin) return null;
  const from = sender.data;
  if (provider === "gmail") {
    const appPassword = process.env.GMAIL_APP_PASSWORD?.replaceAll(" ", "");
    if (!from.endsWith("@gmail.com") || !appPassword || !/^[a-zA-Z0-9]{16}$/.test(appPassword)) return null;
    return { provider, from, appPassword, origin };
  }
  if (provider === "resend" && process.env.RESEND_API_KEY && !from.endsWith("@resend.dev")) {
    return { provider, from, key: process.env.RESEND_API_KEY, origin };
  }
  return null;
}

class DeliveryError extends Error {
  constructor(readonly category: "throttled" | "rejected" | "unavailable" | "configuration") {
    super("Delivery failed");
  }
}

export function mailFailure(event: string, error: unknown, attempt?: number) {
  console.error(JSON.stringify({
    event, attempt, category: error instanceof DeliveryError ? error.category : "internal",
  }));
}

function content(origin: string, message: Message) {
  switch (message.kind) {
    case "reset":
      return {
        subject: "Reset your BitCode password",
        text: `Open this single-use link within 15 minutes to reset your BitCode password:\n\n${origin}/admin/reset-password#${message.token}\n\nIf you did not request this, ignore this message. Never share this link.`,
      };
    case "verification":
      return {
        subject: "Verify your BitCode staff mailbox",
        text: `Enter this code only in the trusted BitCode operator terminal within 10 minutes. Never forward it or share it with support.\n\n${message.code}\n\nIf unexpected, contact BitCode immediately.`,
      };
    case "changed":
      return {
        subject: "Your BitCode password was changed",
        text: "Your BitCode password was changed and all sessions were signed out. If this was not you, secure your email, reset your BitCode password and contact BitCode immediately.",
      };
  }
}

async function deliver(config: Mail, to: string, message: Message) {
  const envelope = { from: config.from, to: [to], ...content(config.origin, message) };
  const key = message.kind === "changed" ? message.eventId : undefined;
  if (config.provider === "gmail") {
    const smtp = createTransport({
      host: "smtp.gmail.com", port: 465, secure: true,
      auth: { user: config.from, pass: config.appPassword },
      tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
      connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000,
      disableFileAccess: true, disableUrlAccess: true, logger: false, debug: false,
    });
    try {
      await smtp.sendMail({ ...envelope, messageId: key ? `<${key}@gmail.com>` : undefined });
    } catch (error) {
      const code = (error as { responseCode?: number }).responseCode ?? 0;
      throw new DeliveryError(code >= 500 ? "rejected" : code >= 400 ? "throttled" : "unavailable");
    } finally {
      smtp.close();
    }
    return;
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: `Bearer ${config.key}`, "Content-Type": "application/json",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    body: JSON.stringify(envelope),
  }).catch(() => { throw new DeliveryError("unavailable"); });
  if (!response.ok) throw new DeliveryError(response.status === 429 ? "throttled"
    : response.status >= 500 ? "unavailable" : "rejected");
}

export async function sendPasswordMail(config: Mail | null, to: string, message: Message) {
  if (!config || !emailSchema.safeParse(to).success || to !== to.trim()) throw new DeliveryError("configuration");
  // Retry the same in-memory secret only for transient failures. Alerts have
  // their own durable attempt budget, including abandoned worker leases.
  try {
    await deliver(config, to, message);
  } catch (error) {
    if (message.kind === "changed" || !(error instanceof DeliveryError) || error.category === "rejected") throw error;
    mailFailure("staff_mail_retry", error, 1);
    await new Promise(resolve => setTimeout(resolve, 1000));
    await deliver(config, to, message);
  }
}
