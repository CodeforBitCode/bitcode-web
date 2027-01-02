import { emailSchema } from "./validation";

export function mailConfiguration() {
  const { RESEND_API_KEY: key, PASSWORD_MAIL_FROM: from, PASSWORD_ORIGIN: origin } = process.env;
  if (!key || !emailSchema.safeParse(from).success || !origin ||
      !/^https:\/\/[a-z0-9.-]+$/i.test(origin) || new URL(origin).origin !== origin) return null;
  return { key, from, origin };
}

export async function sendPasswordMail(
  config: NonNullable<ReturnType<typeof mailConfiguration>>,
  to: string,
  token?: string,
) {
  const subject = token ? "Reset your BitCode password" : "Your BitCode password was changed";
  const text = token
    ? `Open this single-use link within 15 minutes to reset your BitCode password:\n\n${config.origin}/admin/reset-password#${token}\n\nIf you did not request this, ignore this message. Never share this link.`
    : "Your BitCode password was changed and all sessions were signed out. If this was not you, secure your email, reset your BitCode password and contact BitCode immediately.";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { Authorization: `Bearer ${config.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: config.from, to: [to], subject, text }),
  });
  if (!response.ok) throw new Error("Mail unavailable");
}
