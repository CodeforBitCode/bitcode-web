import { createInterface } from "node:readline/promises";
import { randomUUID } from "node:crypto";
import { stdin, stdout } from "node:process";
import { z } from "zod/v4";
import { emailSchema } from "@/lib/auth/validation";
import { operatorDb } from "./operator-db";
import { choosePassword, proveMailbox } from "./operator-input";

async function main() {
  const { db, guard } = await operatorDb();
  if (!stdin.isTTY) throw new Error();
  const prompt = createInterface({ input: stdin, output: stdout });
  const email = await prompt.question("Staff email: ");
  const displayName = await prompt.question("Display name: ");
  const role = await prompt.question("Role (admin/marketing) [admin]: ");
  prompt.close();

  const staff = z.object({
    email: emailSchema,
    displayName: z.string().trim().min(2).max(160),
    role: z.enum(["admin", "marketing"]),
  }).parse({
    email, displayName, role: role.trim() || "admin",
  });
  const id = randomUUID();
  const passwordHash = await choosePassword();
  await proveMailbox(staff.email);
  await db.transaction([
    guard(),
    db`insert into users (id,email,display_name,email_verified_at)
       values (${id},${staff.email},${staff.displayName},now())`,
    db`insert into user_credentials (user_id,password_hash) values (${id},${passwordHash})`,
    db`insert into user_roles (user_id,role) values (${id},${staff.role})`,
    db`insert into staff_mailboxes(user_id,email) values (${id},${staff.email})`,
    db`insert into operator_audit(user_id,operation,ticket) values (${id},'create','provisioning')`,
  ]);
  stdout.write("Verified staff account created.\n");
}
main().catch(() => {
  stdout.write("Staff creation failed. Verify input, mailbox, branch and operator access.\n");
  process.exitCode = 1;
});
