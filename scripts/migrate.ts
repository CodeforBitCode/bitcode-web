import { readMigrationFiles } from "drizzle-orm/migrator";
import { operatorDb } from "./operator-db";

// Neon HTTP's standard migrator runs statements separately. Keep each
// migration and its journal row atomic, and refuse a missing/incorrect prefix.
async function main() {
  const { db, guard } = await operatorDb();
  const files = readMigrationFiles({ migrationsFolder: "./drizzle" });
  const [state] = await db`select to_regclass('drizzle.__drizzle_migrations') is not null as journal,
    to_regtype('public.app_role') is not null as existing`;
  if (!state.journal) {
    if (state.existing) throw new Error();
    await db.transaction([guard(), db`create schema if not exists drizzle`,
      db`create table drizzle.__drizzle_migrations(id serial primary key, hash text not null, created_at bigint)`]);
  }
  const rows = await db`select hash,created_at from drizzle.__drizzle_migrations order by created_at`;
  if ((!rows.length && state.existing) || rows.some((row, i) =>
    row.hash !== files[i]?.hash || Number(row.created_at) !== files[i]?.folderMillis)) throw new Error();

  for (let i = rows.length; i < files.length; i++) {
    const file = files[i];
    await db.transaction([
      guard(), db`set local lock_timeout='5s'`, db`lock table drizzle.__drizzle_migrations in exclusive mode`,
      db`select 1/(count(*)=${i})::int from drizzle.__drizzle_migrations`,
      ...file.sql.filter(s => s.trim()).map(s => db.query(s)),
      db`insert into drizzle.__drizzle_migrations(hash,created_at) values (${file.hash},${file.folderMillis})`,
    ]);
    console.log("Applied migration", i);
  }
  console.log("Migration history verified.");
}
main().catch(() => {
  console.error("Migration stopped. Check operator role, branch ID, duplicate emails and journal history.");
  process.exitCode = 1;
});
