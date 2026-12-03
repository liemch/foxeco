import assert from "node:assert/strict";
import { copyFile, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { applyMigrations, migrationConnection } from "../scripts/migrate.mjs";

const production = {
  VERCEL_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://projectref.supabase.co",
  DATABASE_URL: "postgresql://runtime.projectref:test@aws-0-region.pooler.supabase.com:6543/postgres",
  FOX_MIGRATION_DATABASE_URL: "postgresql://postgres.projectref:test@aws-0-region.pooler.supabase.com:5432/postgres",
};

test("Production migrations use a separate login in the deployment's Supabase project", () => {
  assert.equal(migrationConnection({ ...production, VERCEL_ENV: "preview" }), null);
  assert.equal(migrationConnection(production).port, 5432);
  assert.throws(() => migrationConnection({}), /System Environment Variables/);
  assert.throws(() => migrationConnection({ ...production, FOX_MIGRATION_DATABASE_URL: "" }), /FOX_MIGRATION_DATABASE_URL/);
  assert.throws(() => migrationConnection({
    ...production, FOX_MIGRATION_DATABASE_URL: production.FOX_MIGRATION_DATABASE_URL.replace(":5432", ":6543"),
  }), /Session pooler/);
  assert.throws(() => migrationConnection({
    ...production, FOX_MIGRATION_DATABASE_URL: "postgresql://postgres:test@db.otherref.supabase.co:5432/postgres",
  }), /same Supabase database/);
  assert.throws(() => migrationConnection({
    ...production, FOX_MIGRATION_DATABASE_URL: production.FOX_MIGRATION_DATABASE_URL.replace("postgres.projectref", "runtime.projectref"),
  }), /separate database login/);
});

function queryClient(db) {
  return {
    async query(sql, parameters) {
      if (parameters) return db.query(sql, parameters);
      const [result] = await db.exec(sql);
      return result;
    },
  };
}

test("Deploy applies pending CR-01 to an existing database and records it only once", async () => {
  const db = new PGlite("memory://");
  const client = queryClient(db);
  try {
    // Start from the history shape used by Supabase projects that applied the first two files.
    const baseline = await mkdtemp(join(tmpdir(), "foxeco-baseline-"));
    try {
      for (const name of ["202611300001_foxeco_hub.sql", "202611300002_private_media.sql"]) {
        await copyFile(new URL("../supabase/migrations/" + name, import.meta.url), join(baseline, name));
      }
      assert.equal((await applyMigrations(client, baseline)).length, 2);
    } finally {
      await rm(baseline, { recursive: true, force: true });
    }
    await db.query("update foxeco.campaigns set title='Existing campaign'");
    await db.query(`
      insert into foxeco.rounds (campaign_id, name, starts_at, ends_at, published_at)
      select id, 'Previous round', now(), now() + interval '14 days', now()
      from foxeco.campaigns`);
    const applied = await applyMigrations(client);
    assert.ok(applied.includes("20261201012610_forum_weekly_top.sql"));
    assert.deepEqual(await applyMigrations(client), []);
    const { rows: [campaign] } = await db.query("select title, participation_group_url, shared_rules from foxeco.campaigns");
    assert.deepEqual(campaign, { title: "Existing campaign", participation_group_url: null, shared_rules: "" });
    const { rows: [historic] } = await db.query("select name, pilot_week, survey_results from foxeco.rounds");
    assert.deepEqual(historic, { name: "Previous round", pilot_week: null, survey_results: "" });
    const { rows: [run] } = await db.query("select count(*)::int total from supabase_migrations.schema_migrations");
    assert.equal(run.total, 2 + applied.length);
  } finally {
    await db.close();
  }
});

test("Survey template migration attaches existing Hub rounds and responses to the original questionnaire", async () => {
  const previous = await mkdtemp(join(tmpdir(), "foxeco-survey-baseline-"));
  const db = new PGlite("memory://");
  const client = queryClient(db);
  const version = "20261202111224_survey_templates.sql";
  const migrations = new URL("../supabase/migrations/", import.meta.url);
  try {
    for (const name of (await readdir(migrations)).filter(name => name.endsWith(".sql") && name < version)) {
      await copyFile(new URL(name, migrations), join(previous, name));
    }
    await applyMigrations(client, previous);
    const { rows: [round] } = await db.query(`
      insert into foxeco.rounds (campaign_id,name,starts_at,ends_at,pilot_week,survey_on_hub)
      select id,'Đợt cũ',now(),now()+interval '7 days',1,true from foxeco.campaigns returning id`);
    await db.query(`
      insert into foxeco.survey_responses (id,round_id,answers)
      values (gen_random_uuid(),$1,'{"rating":4}')`, [round.id]);
    assert.ok((await applyMigrations(client)).includes(version));
    const { rows: [preserved] } = await db.query(`
      select (r.survey_version_id=s.survey_version_id) as assigned,v.version,v.questions,s.answers
      from foxeco.rounds r join foxeco.survey_responses s on s.round_id=r.id
      join foxeco.survey_template_versions v on v.id=s.survey_version_id where r.id=$1`, [round.id]);
    assert.equal(preserved.assigned, true);
    assert.equal(preserved.version, 1);
    assert.equal(preserved.questions.length, 7);
    assert.ok(preserved.questions.some(question => question.id === "rating"));
    assert.deepEqual(preserved.answers, { rating: 4 });
  } finally {
    await db.close();
    await rm(previous, { recursive: true, force: true });
  }
});

test("A failed deployment rolls back both SQL changes and migration history", async () => {
  const directory = await mkdtemp(join(tmpdir(), "foxeco-migrations-"));
  const db = new PGlite("memory://");
  try {
    await writeFile(join(directory, "202611300001_create.sql"), "create table public.deploy_probe (id integer);");
    await writeFile(join(directory, "202611300002_invalid.sql"), "insert into public.missing_table values (1);");
    await assert.rejects(applyMigrations(queryClient(db), directory), /202611300002_invalid\.sql failed/);
    const { rows: [state] } = await db.query(`
      select to_regclass('public.deploy_probe') as probe,
             to_regclass('supabase_migrations.schema_migrations') as history`);
    assert.deepEqual(state, { probe: null, history: null });
  } finally {
    await db.close();
    await rm(directory, { recursive: true, force: true });
  }
});
