import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { z } from "zod/v4";
import { emailSchema } from "@/lib/auth/validation";
import { operatorDb } from "./operator-db";
import { choosePassword, proveMailbox } from "./operator-input";
import { commitOperation } from "./staff-operation";

async function main() {
  const mode = process.argv[2];
  if (!stdin.isTTY || !["verify", "recover"].includes(mode)) throw new Error();
  const connection = await operatorDb();
  const { db, guard, branch } = connection;
  const prompt = createInterface({ input: stdin, output: stdout });
  try {
    const id = z.uuid().parse(await prompt.question("Staff UUID from protected inventory: "));
    const currentEmail = emailSchema.parse(await prompt.question("Recorded staff email: "));
    const email = mode === "recover"
      ? emailSchema.parse(await prompt.question("Independently confirmed destination email: "))
      : currentEmail;
    const ticket = z.string().regex(/^[A-Z]{2,12}-[0-9]{1,12}$/).parse(
      await prompt.question("Authorized incident reference (e.g. OPS-123): "));
    const confirm = await prompt.question(`Confirm identity checked and ${mode} on ${branch} by typing the branch ID: `);
    if (confirm !== branch) throw new Error();
    prompt.close();
    await db.transaction([guard(), db`insert into operator_audit(user_id,operation,ticket)
      values (${id},${mode + "_started"},${ticket})`]);
    const passwordHash = mode === "recover" ? await choosePassword() : undefined;
    await proveMailbox(email);
    await commitOperation(connection, { id, email, currentEmail, passwordHash, ticket });
    stdout.write("Operation committed and audited.\n");
  } finally {
    prompt.close();
  }
}
main().catch(() => {
  console.error("Operation stopped. Check the audit trail before retrying.");
  process.exitCode = 1;
});
