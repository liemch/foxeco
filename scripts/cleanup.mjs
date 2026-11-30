import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const { DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!DATABASE_URL || !NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  throw new Error("Set DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY for the selected environment.");
}
const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1 });
const bucket = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
}).storage.from("foxeco-posts");

try {
  const expired = `
    (post_id is null or revoked_at is not null)
    and greatest(created_at, coalesce(revoked_at, created_at)) < clock_timestamp() - interval '1 day'`;
  const { rows } = await pool.query(`
    select id, object_path from foxeco.post_media where ${expired} order by created_at limit 200`);
  if (rows.length) {
    const { error } = await bucket.remove(rows.map(row => row.object_path));
    if (error) throw new Error("Supabase Storage could not remove the selected files.");
    await pool.query(`
      delete from foxeco.post_media where id=any($1::uuid[]) and ${expired}`, [rows.map(row => row.id)]);
  }
  const { rowCount } = await pool.query("delete from foxeco.request_limits where window_start < statement_timestamp() - interval '2 days'");
  console.log(`Removed ${rows.length} expired photo records and ${rowCount} rate limit records.`);
} finally {
  await pool.end();
}
