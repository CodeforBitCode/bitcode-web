import { stdin, stdout } from "node:process";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mailConfiguration, sendPasswordMail } from "@/lib/auth/password-mail";
import { newPasswordSchema } from "@/lib/auth/new-password";
import { hashPassword } from "@/lib/auth/password";

export async function readHidden(prompt: string) {
  if (!stdin.isTTY || !stdin.setRawMode) {
    throw new Error("Admin creation requires an interactive terminal.");
  }

  stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");

  return new Promise<string>((resolve, reject) => {
    let value = "";
    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      stdout.write("\n");
    };
    const onData = (input: string) => {
      for (const character of input) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Admin creation cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
        } else if (character >= " ") {
          value += character;
        }
      }
    };
    stdin.on("data", onData);
  });
}

export async function choosePassword() {
  const password = await readHidden("New password (15–128 characters): ");
  if (!newPasswordSchema.safeParse(password).success ||
      password !== await readHidden("Confirm new password: ")) throw new Error();
  return hashPassword(password);
}

export async function proveMailbox(email: string, read = readHidden) {
  const code = randomBytes(32).toString("base64url");
  const expires = Date.now() + 600_000;
  await sendPasswordMail(mailConfiguration(), email, { kind: "verification", code });
  const input = Buffer.from(await read("Mailbox verification code: "));
  if (Date.now() >= expires || input.length !== code.length ||
      !timingSafeEqual(input, Buffer.from(code))) throw new Error();
}
