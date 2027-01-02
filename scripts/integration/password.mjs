// Disposable local PostgreSQL only. Exercise Drizzle and Neon SQL generation,
// replacing the Neon HTTP transport with a separate PG connection per request.
import EmbeddedPostgres from "embedded-postgres";
import assert from "node:assert/strict";
import { mkdtemp, readdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import recovery from "../../lib/auth/password-repository.ts";
import repositories from "../../lib/auth/repository.ts";
import passwords from "../../lib/auth/password.ts";
import limits from "../../lib/rate-limit.ts";
import tokens from "../../lib/auth/tokens.ts";

process.env.DATABASE_URL = "postgresql://test:test@localhost/test";
const pg = new EmbeddedPostgres({
  databaseDir: await mkdtemp(join(tmpdir(), "bitcode-")),
  autoRehydrateSymlinks: true, persistent: false, port: 55437,
  password: randomBytes(32).toString("hex"), onLog() {}, onError() {},
});
await pg.initialise();
await pg.start();
const client = pg.getPgClient();
try {
  await client.connect();
  for (const file of (await readdir("drizzle")).filter(f => f.endsWith(".sql")).sort()) {
    await client.query(await readFile(join("drizzle", file), "utf8"));
  }
  globalThis.fetch = async (_, init) => {
    const body = JSON.parse(init.body);
    const connection = pg.getPgClient();
    await connection.connect();
    try {
      await connection.query("begin");
      const results = [];
      for (const { query, params } of body.queries ?? [body]) {
        const { rows, fields, rowCount } = await connection.query({ text: query, values: params, rowMode: "array" });
        results.push({ fields, rowCount, rows: rows.map(row => row.map(v => v == null ? null : String(v))) });
      }
      await connection.query("commit");
      return Response.json(body.queries ? { results } : results[0]);
    } finally {
      await connection.end();
    }
  };
  const email = "staff@example.org";
  const { rows: [{ id }] } = await client.query(
    "insert into users (email, display_name, email_verified_at) values ($1,'Staff',now()) returning id", [email]);
  const old = await passwords.hashPassword(randomBytes(32).toString("hex"));
  const next = await passwords.hashPassword(randomBytes(32).toString("hex"));
  await client.query("insert into user_credentials (user_id,password_hash) values ($1,$2)", [id, old]);
  const digest = () => tokens.hashSessionToken(tokens.createSessionToken());
  assert.equal(await recovery.issueReset(email, digest()), undefined);
  await client.query("insert into user_roles (user_id,role) values ($1,'admin')", [id]);
  const login = (hash, session = digest()) => repositories.authenticationRepository.createSession(
    id, session, new Date(Date.now() + 60000), new Date(), hash);
  assert(await login(old));
  assert(await login(old));
  const first = digest(), second = digest(), expired = digest();
  for (const key of [first, second, expired]) assert.equal(await recovery.issueReset(email, key), email);
  await client.query("update password_resets set expires_at=now() where token_hash=$1", [expired]);
  const reset = key => recovery.rotatePassword(id, email, next, { digest: key });
  assert(!await recovery.resetOwner(expired));
  assert(!await reset(expired));
  assert(!await reset(digest()));
  assert.equal((await recovery.resetOwner(first)).id, id);
  assert(!await recovery.rotatePassword(id, email, next, { verifiedHash: old, sessionHash: digest() }));
  assert.equal((await client.query("select * from auth_sessions")).rowCount, 2);
  // Force revocation to fail after the password update and check rollback.
  await client.query(`
    create function reject_delete() returns trigger language plpgsql as $$
      begin raise exception 'forced failure'; end; $$;
    create trigger reject_delete before delete on auth_sessions
      for each row execute function reject_delete()
  `);
  await assert.rejects(reset(first));
  await client.query("drop trigger reject_delete on auth_sessions");
  assert.equal((await client.query("select 1 from user_credentials where password_hash=$1", [old])).rowCount, 1);
  assert.equal((await client.query("select 1 from password_resets")).rowCount, 3);
  assert.equal((await client.query("select 1 from auth_sessions")).rowCount, 2);
  const winners = await Promise.all([reset(first), reset(first), reset(second)]);
  assert.equal(winners.filter(Boolean).length, 1);
  assert(!await reset(first));
  assert(!await login(old));
  for (const table of ["auth_sessions", "password_resets"]) {
    assert.equal((await client.query("select 1 from " + table)).rowCount, 0);
  }
  const sessionHash = digest();
  assert(await login(next, sessionHash));
  assert(!await recovery.rotatePassword(id, email, old, { verifiedHash: old, sessionHash }));
  assert(await recovery.rotatePassword(id, email, old, { verifiedHash: next, sessionHash }));
  assert.equal((await client.query("select 1 from auth_sessions")).rowCount, 0);
  const attempts = await Promise.all(Array.from({ length: 8 }, () => limits.allowPasswordAttempt("forgot", email)));
  assert.equal(attempts.filter(Boolean).length, 3);
  console.log("Local PostgreSQL recovery checks passed.");
} catch (error) {
  console.error("Recovery checks failed", error.code, error.stack?.split("\n").filter(line => line.startsWith("    at ")).slice(0, 4));
  process.exitCode = 1;
} finally {
  await client.end();
  await pg.stop();
}
