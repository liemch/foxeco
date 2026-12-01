import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { rootCertificates } from "node:tls";
import { fileURLToPath, pathToFileURL } from "node:url";
import pg from "pg";

const directory = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

class MigrationError extends Error {}

function databaseConnection(value, name) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    const port = Number(url.port || 5432);
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    const database = decodeURIComponent(url.pathname.slice(1));
    const hasOverride = ["host", "hostaddr", "port", "user", "dbname", "database", "password"]
      .some(key => url.searchParams.has(key));
    if (!["postgres:", "postgresql:"].includes(url.protocol) || !host || !user || !password ||
      !database || hasOverride || url.hash) throw new Error();
    return { host, port, user, password, database };
  } catch {
    throw new MigrationError(`Set ${name} to a PostgreSQL connection URL.`);
  }
}

function pointsToProject(connection, ref) {
  return connection.host === `db.${ref}.supabase.co` ||
    (connection.host.endsWith(".pooler.supabase.com") && connection.user.endsWith("." + ref));
}

export function migrationConnection(env) {
  if (env.VERCEL_ENV === "preview" || env.VERCEL_ENV === "development") return null;
  if (env.VERCEL_ENV !== "production") {
    throw new MigrationError("Enable Vercel System Environment Variables so the build can identify Production.");
  }
  const api = URL.parse(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  const ref = api?.protocol === "https:" && api.hostname.match(/^([a-z0-9]+)\.supabase\.co$/)?.[1];
  if (!ref) throw new MigrationError("Set NEXT_PUBLIC_SUPABASE_URL to the Production Supabase project URL.");
  const migration = databaseConnection(env.FOX_MIGRATION_DATABASE_URL, "FOX_MIGRATION_DATABASE_URL");
  const runtime = databaseConnection(env.DATABASE_URL, "DATABASE_URL");
  if (migration.port !== 5432) {
    throw new MigrationError("FOX_MIGRATION_DATABASE_URL needs a Supabase direct or Session pooler URL on port 5432.");
  }
  if (!pointsToProject(migration, ref) || !pointsToProject(runtime, ref) || migration.database !== runtime.database) {
    throw new MigrationError("The migration URL, DATABASE_URL and NEXT_PUBLIC_SUPABASE_URL must target the same Supabase database.");
  }
  const role = connection => connection.user.endsWith("." + ref) ? connection.user.slice(0, -ref.length - 1) : connection.user;
  if (role(migration) === role(runtime)) {
    throw new MigrationError("Use a separate database login for FOX_MIGRATION_DATABASE_URL.");
  }
  return migration;
}

export async function applyMigrations(client, migrationDirectory = directory) {
  const files = (await readdir(migrationDirectory)).filter(file => file.endsWith(".sql")).sort();
  const migrations = new Map();
  for (const file of files) {
    const match = file.match(/^(\d+)_([\w-]+)\.sql$/);
    if (!match || migrations.has(match[1])) throw new MigrationError(`Invalid or duplicate migration filename: ${file}.`);
    const [, version, name] = match;
    migrations.set(version, { name, file, sql: await readFile(join(migrationDirectory, file), "utf8") });
  }
  if (!migrations.size) throw new MigrationError("No SQL migrations found in supabase/migrations.");

  await client.query("begin isolation level read committed");
  try {
    // Hold the lock until both schema changes and their Supabase history records commit.
    await client.query("select pg_advisory_xact_lock(hashtext('foxeco.supabase_migrations'))");
    await client.query(`
      create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (version text primary key);
      alter table supabase_migrations.schema_migrations add column if not exists name text;
      alter table supabase_migrations.schema_migrations add column if not exists statements text[];
    `);
    const { rows } = await client.query("select version from supabase_migrations.schema_migrations order by version");
    const applied = new Set(rows.map(row => row.version));
    const latest = rows.at(-1)?.version;
    const updated = [];
    for (const [version, { name, file, sql }] of migrations) {
      if (applied.has(version)) continue;
      if (latest && version < latest) {
        throw new MigrationError(`Migration ${file} is missing from history before version ${latest}. Check Supabase migration history.`);
      }
      try {
        await client.query(sql);
        await client.query(
          "insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)",
          [version, name, [sql]],
        );
      } catch (error) {
        throw new MigrationError(`Migration ${file} failed (${errorCode(error)}).`);
      }
      updated.push(file);
    }
    await client.query("commit");
    return updated;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  }
}

function errorCode(error) {
  return /^[A-Z0-9_]+$/.test(error?.code ?? "") ? error.code : "unknown error";
}

async function migrateOnVercel() {
  const connection = migrationConnection(process.env);
  if (!connection) {
    console.log("Supabase migrations run during Vercel Production builds.");
    return;
  }
  const supabaseCa = await readFile(new URL("../supabase/certs/prod-ca-2021.crt", import.meta.url), "utf8");
  const client = new pg.Client({
    ...connection,
    connectionTimeoutMillis: 10_000,
    ssl: { rejectUnauthorized: true, ca: [...rootCertificates, supabaseCa] },
  });
  try {
    await client.connect();
    const applied = await applyMigrations(client);
    for (const file of applied) console.log(`Applied ${file}`);
    if (!applied.length) console.log("Supabase migrations are up to date.");
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  migrateOnVercel().catch(error => {
    console.error(error instanceof MigrationError ? error.message : `Supabase migration step failed (${errorCode(error)}).`);
    process.exitCode = 1;
  });
}
