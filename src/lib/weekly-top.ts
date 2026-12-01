import { campaignId, timezone, UserError } from "./config";
import { getRounds, published } from "./content";
import { database, type Query } from "./db";
import { usesSampleTop } from "./forum";
import { roundTopKey, topPeriods } from "./top-periods";
import { parseWeeklySheet, readWeeklySheet, type TopEntry } from "./weekly-sheet";

type TopSnapshot = { week_start: string; entries: TopEntry[]; updated_at: Date; withdrawn_at: Date | null };

const linkedRound = `
  from foxeco.rounds r join foxeco.campaigns c on c.id = r.campaign_id
  where r.campaign_id = $1 and r.pilot_week is not null
    and date_trunc('week', r.starts_at at time zone '${timezone}')::date = snapshot.week_start`;

const availableTop = `
  from foxeco.forum_weekly_top snapshot
  where ($2::date is null or snapshot.week_start = $2::date)
    and ($3::boolean or (snapshot.withdrawn_at is null and (
      exists (select 1 ${linkedRound} and ${published})
      or (
        snapshot.entries -> 0 ->> 'valid_orders' is null
        and snapshot.week_start <= date_trunc('week', statement_timestamp() at time zone '${timezone}')::date
        and not exists (select 1 ${linkedRound})
      )
    )))`;

export async function topWeeks(includeWithdrawn = false) {
  const rows = await database().query<{ week_start: string }>(`
    select to_char(snapshot.week_start, 'YYYY-MM-DD') week_start
    ${availableTop} order by snapshot.week_start desc`, [campaignId, null, includeWithdrawn]);
  return rows.map(row => row.week_start);
}

export async function getWeeklyTop(week: string, includeWithdrawn = false) {
  const [row] = await database().query<TopSnapshot>(`
    select to_char(snapshot.week_start, 'YYYY-MM-DD') week_start, entries, updated_at, withdrawn_at
    ${availableTop}`, [campaignId, week, includeWithdrawn]);
  return row ?? null;
}

async function changeTop<T>(run: (query: Query) => Promise<T>) {
  return database().transaction(async query => {
    // Serialize Sheet reads with publishing and withdrawal so an older read cannot overwrite a later action.
    const [lock] = await query<{ acquired: boolean }>(
      "select pg_try_advisory_xact_lock(hashtext('foxeco.forum_weekly_top')) acquired");
    if (!lock.acquired) throw new UserError("Bảng Top đang được cập nhật. Vui lòng thử lại sau.");
    return run(query);
  });
}

export async function syncWeeklyTop(actor: string, restoreWeek?: string) {
  return changeTop(async query => {
    let sample: { key: string; firstKey: string } | undefined;
    if (usesSampleTop()) {
      const rounds = await getRounds(false, query);
      const { key } = topPeriods(rounds, [], null);
      if (key && rounds[0]) sample = { key, firstKey: roundTopKey(rounds[0]) };
    }
    const weeks = parseWeeklySheet(await readWeeklySheet(sample));
    if (restoreWeek && !weeks.has(restoreWeek)) {
      throw new UserError("Đợt này chưa có dòng published = TRUE trong Google Sheets.");
    }
    const [updated] = await query<{ count: number }>(`
      with saved as (
        insert into foxeco.forum_weekly_top as top (week_start, entries, updated_by)
        select week_start, entries, $2 from jsonb_to_recordset($1::jsonb) as sheet(week_start date, entries jsonb)
        where $3::date is null or week_start=$3
        on conflict (week_start) do update
          set entries=excluded.entries, updated_by=excluded.updated_by, updated_at=excluded.updated_at,
            withdrawn_at=null, withdrawn_by=null
          where top.withdrawn_at is null or top.week_start=$3
        returning 1
      )
      select count(*)::int count from saved`, [
      JSON.stringify(Array.from(weeks, ([week_start, entries]) => ({ week_start, entries }))), actor, restoreWeek ?? null,
    ]);
    return { updated: updated.count, skipped: restoreWeek ? 0 : weeks.size - updated.count };
  });
}

export async function withdrawWeeklyTop(week: string, actor: string) {
  return changeTop(async query => {
    const [row] = await query(`
      update foxeco.forum_weekly_top set withdrawn_at=statement_timestamp(), withdrawn_by=$2
      where week_start=$1 and withdrawn_at is null returning week_start`, [week, actor]);
    if (!row) throw new UserError("Đợt này chưa có Top đang công bố.");
  });
}
