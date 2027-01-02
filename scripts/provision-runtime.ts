import { readFileSync } from "node:fs";
import { operatorDb } from "./operator-db";

async function main() {
  const { db, guard } = await operatorDb();
  const statements = readFileSync("scripts/runtime-role.sql", "utf8").split(";").filter(s => s.trim());
  await db.transaction([guard(), ...statements.map(statement => db.query(statement))]);
  console.log("Runtime role created. Set a password separately before use.");
}
main().catch(e => {
  console.error("Runtime provisioning failed", e.code ?? "preflight");
  process.exitCode = 1;
});
