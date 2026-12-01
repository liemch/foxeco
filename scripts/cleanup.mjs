import pg from "pg";

const { DATABASE_URL } = process.env;
if (!DATABASE_URL) throw new Error("Set DATABASE_URL for the selected environment.");
const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 1 });

try {
  const { rowCount } = await pool.query("delete from foxeco.request_limits where window_start < statement_timestamp() - interval '2 days'");
  console.log(`Removed ${rowCount} expired rate limit records.`);
} finally {
  await pool.end();
}
