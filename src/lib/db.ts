import { readFile, mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { Pool } from "pg";
import type { PGlite } from "@electric-sql/pglite";
import { isDemo } from "./config";

export type Query = <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
export type Database = { query: Query; transaction: <T>(run: (query: Query) => Promise<T>) => Promise<T> };

const processState = globalThis as typeof globalThis & { foxecoDb?: Database; foxecoDemo?: Promise<PGlite> };

async function initDemo() {
  await mkdir(".local", { recursive: true });
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(process.env.FOX_DEMO_DB_PATH || ".local/db");
  await db.waitReady;
  await db.exec("create table if not exists local_migrations (name text primary key)");
  const base = join(process.cwd(), "supabase");
  const files = (await readdir(join(base, "migrations")))
    .filter(name => name.endsWith(".sql")).sort().map(name => join("migrations", name)).concat("seed.sql");
  for (const file of files) {
    const sql = await readFile(join(base, file), "utf8");
    await db.transaction(async tx => {
      const { rows } = await tx.query("select name from local_migrations where name = $1", [file]);
      if (rows.length) return;
      await tx.exec(sql);
      await tx.query("insert into local_migrations values ($1)", [file]);
    });
  }
  return db;
}

export function database(): Database {
  if (processState.foxecoDb) return processState.foxecoDb;
  if (isDemo()) {
    const demo = () => processState.foxecoDemo ??= initDemo();
    return processState.foxecoDb = {
      query: async (sql, params) => (await (await demo()).query(sql, params)).rows as never,
      transaction: async run => (await demo()).transaction(tx =>
        run(async (sql, params) => (await tx.query(sql, params)).rows as never)),
    };
  }
  let connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");
  const databaseUrl = URL.parse(connectionString);
  if (databaseUrl) {
    const { host, sslmode, sslrootcert } = Object.fromEntries(databaseUrl.searchParams);
    const hostname = (host || databaseUrl.hostname).toLowerCase();
    if (hostname.endsWith(".pooler.supabase.com") && sslmode === "verify-full" && !sslrootcert) {
      // Supavisor uses Supabase's private CA, which is absent from Node's default trust store.
      databaseUrl.searchParams.set("sslrootcert", join(process.cwd(), "supabase", "certs", "prod-ca-2021.crt"));
      connectionString = databaseUrl.href;
    }
  }
  const pool = new Pool({ connectionString, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 5_000 });
  pool.on("error", error => console.error("FoxEco database pool:", (error as NodeJS.ErrnoException).code ?? error.name));
  return processState.foxecoDb = {
    query: async (sql, params) => (await pool.query(sql, params)).rows as never,
    transaction: async run => {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await run(async (sql, params) => (await client.query(sql, params)).rows as never);
        await client.query("commit");
        return result;
      } catch (error) {
        try { await client.query("rollback"); } catch { /* connection is already closed */ }
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
