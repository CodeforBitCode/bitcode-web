import { neon, neonConfig } from "@neondatabase/serverless";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
config({ quiet: true });

export const developmentBranch = "br-patient-glitter-a59exxef";

export async function operatorDb() {
  const url = process.env.MIGRATION_DATABASE_URL;
  const branch = process.env.EXPECTED_NEON_BRANCH_ID;
  if (!url || url === process.env.DATABASE_URL || new URL(url).username === "bitcode_runtime" ||
      !branch || !/^br-[a-z0-9-]+$/.test(branch)) {
    throw new Error("Separate operator credentials and expected branch required");
  }
  if (process.env.NEON_POOLER_HTTPS === "1") {
    if (!new URL(url).hostname.endsWith(".neon.tech")) throw new Error("Expected Neon host");
    neonConfig.fetchEndpoint = host => `https://${host}/sql`;
  }
  const db = neon(url, { fetchOptions: { redirect: "error" } });
  const [[identity]] = await db.transaction([
    db`select current_setting('neon.branch_id') as branch`,
  ], { readOnly: true });
  if (identity.branch !== branch) throw new Error("Branch mismatch");
  const guard = () => db`select 1 / (current_setting('neon.branch_id') = ${branch})::int`;
  return { db, guard, branch };
}
