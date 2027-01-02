import { randomBytes } from "node:crypto";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { developmentBranch, operatorDb } from "./operator-db";

// Only for engg-dev's unjournaled 0000–0003 baseline. Replay in a private
// namespace, then compare PostgreSQL's canonical descriptions in both directions.
const catalog = `
with relations as (
  select c.*, n.nspname as ns from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public',$1) and relkind in ('r','p','v','m','S')
), definitions(ns,kind,name,definition) as (
  select ns,'table',relname::text,concat_ws('|',relkind,relrowsecurity,relforcerowsecurity,relpersistence)
    from relations
  union all select ns,'column',relname||'.'||a.attname,
    concat_ws('|',a.attnum,format_type(a.atttypid,a.atttypmod),a.attnotnull,a.attidentity,
      a.attgenerated,a.attcollation,pg_get_expr(d.adbin,d.adrelid))
    from relations c join pg_attribute a on a.attrelid=c.oid
    left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum
    where a.attnum>0 and not a.attisdropped
  union all select ns,'constraint',relname||'.'||conname,pg_get_constraintdef(k.oid)
    from relations c join pg_constraint k on k.conrelid=c.oid
  union all select ns,'index',relname,concat_ws('|',indisvalid,indisready,pg_get_indexdef(indexrelid))
    from relations c join pg_index i on i.indrelid=c.oid
  union all select ns,'trigger',tgname,pg_get_triggerdef(t.oid)||t.tgenabled::text
    from relations c join pg_trigger t on t.tgrelid=c.oid where not tgisinternal
  union all select nspname,'enum',typname,string_agg(enumlabel,',' order by enumsortorder)
    from pg_type t join pg_namespace n on n.oid=t.typnamespace join pg_enum e on e.enumtypid=t.oid
    where nspname in ('public',$1) group by nspname,typname
  union all select nspname,'function',proname,pg_get_functiondef(p.oid)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where nspname in ('public',$1) and prokind='f'
      and not exists (select from pg_depend where classid='pg_proc'::regclass and objid=p.oid and deptype='e')
), actual as (select kind,name,definition from definitions where ns='public'),
expected as (select kind,name,replace(definition,$1||'.','public.') from definitions where ns=$1)
select distinct kind,name from (
 (select * from actual except all select * from expected)
 union all (select * from expected except all select * from actual)
) differences`;

async function main() {
  const { db, guard, branch } = await operatorDb();
  if (branch !== developmentBranch) throw new Error();
  const history = readMigrationFiles({ migrationsFolder: "./drizzle" }).slice(0, 4);
  const sandbox = "baseline_" + randomBytes(10).toString("hex");
  const apply = process.argv[2] === "--apply";
  const journal = apply ? "drizzle.__drizzle_migrations" : sandbox + ".journal";
  const queries = [
    guard(), db`select pg_advisory_xact_lock(8120764)`,
    db`set local lock_timeout='4s'`,
    db.query(`create schema ${sandbox}`), db.query(`set local search_path=${sandbox},pg_catalog`),
    ...history.flatMap(m => m.sql.map(s => db.query(s.replaceAll('"public".', `"${sandbox}".`)))),
    db`set local search_path=pg_catalog`,
    db.query(`create temporary table baseline_diff on commit drop as ${catalog}`, [sandbox]),
    db.query(`create table ${sandbox}.journal(id serial primary key, hash text not null, created_at bigint)`),
    db.query(`lock table ${journal} in exclusive mode`),
    db.query(`select 1/(count(*)=0)::int from ${journal}`),
    db.query(`insert into ${journal}(hash,created_at)
      select * from unnest($1::text[], $2::bigint[]) where not exists(select from baseline_diff)`,
      [history.map(m => m.hash), history.map(m => m.folderMillis)]),
    db.query(`select count(*) as records from ${journal}`),
    db`select kind,name from baseline_diff`,
    db.query(`drop schema ${sandbox} cascade`),
  ];
  const results = await db.transaction(queries);
  const diff = results.at(-2)!;
  console.log(apply ? "Development" : "Rehearsal", results.at(-3), "differences", diff.length);
  if (diff.length) {
    console.log(diff.slice(0, 15));
    process.exitCode = 1;
  }
}
main().catch(e => { console.error("Reconciliation stopped", e.code ?? "preflight"); process.exitCode = 1; });
