import { currentWeek, dateAfter, type Category, UserError } from "./config";
import { database } from "./db";
import { published } from "./content";

type Rank = {
  id: string; rank: number; points: number; author_name: string | null;
  body: string | null; category: Category | null;
};

const weeklyScores = `
  select p.id,p.author_name,p.body,p.category,p.approved_at, count(h.browser_id)::int points
  from foxeco.posts p
  join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
  left join foxeco.reactions h on h.post_id=p.id and h.created_at >= p.approved_at
    and h.created_at < (($1::date + 7)::timestamp at time zone 'Asia/Ho_Chi_Minh')
  where p.status='approved' and ${published}
    and p.approved_at >= ($1::date::timestamp at time zone 'Asia/Ho_Chi_Minh')
    and p.approved_at < (($1::date + 7)::timestamp at time zone 'Asia/Ho_Chi_Minh')
  group by p.id
  order by points desc,p.approved_at,p.id limit 10`;

export async function getRank(week: string) {
  const [run] = await database().query<{ finalized_at: Date }>(
    "select finalized_at from foxeco.weekly_rank_runs where week_start=$1::date", [week]);
  if (!run) {
    const scores = await database().query<Omit<Rank, "rank">>(weeklyScores, [week]);
    return { finalized: null, entries: scores.map((entry, i) => ({ ...entry, rank: i + 1 })) };
  }
  const entries = await database().query<Rank>(`
    select p.id,e.rank,e.points,
      case when eligible.show then p.author_name end author_name,
      case when eligible.show then p.body end body,
      case when eligible.show then p.category end category
    from foxeco.weekly_rank_entries e join foxeco.posts p on p.id=e.post_id
    join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
    cross join lateral (
      select (p.status='approved' and p.approved_at=e.approved_at and ${published}) as show
    ) eligible
    where e.week_start=$1::date order by e.rank`, [week]);
  return { finalized: run.finalized_at, entries };
}

export async function rankWeeks() {
  const current = currentWeek();
  const rows = await database().query<{ week: string }>(`
    select week_start::text week from foxeco.weekly_rank_runs
    union
    select distinct date_trunc('week',p.approved_at at time zone 'Asia/Ho_Chi_Minh')::date::text
    from foxeco.posts p join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where p.status='approved' and ${published}
    order by week desc`);
  return [...new Set([current, dateAfter(current, -7), ...rows.map(row => row.week)])].sort().reverse();
}

export async function finalizeRank(week: string, actor: string) {
  return database().transaction(async query => {
    const [run] = await query<{ week_start: string }>(`
      insert into foxeco.weekly_rank_runs (week_start,actor_id)
      select $1::date,$2 where (($1::date + 7)::timestamp at time zone 'Asia/Ho_Chi_Minh') <= clock_timestamp()
      on conflict (week_start) do nothing returning week_start::text`, [week, actor]);
    if (!run) {
      if (week >= currentWeek()) throw new UserError("Chỉ chốt được tuần đã kết thúc.");
      return false;
    }
    await query(`
      insert into foxeco.weekly_rank_entries (week_start,post_id,approved_at,points,rank)
      select $1::date,id,approved_at,points,row_number() over (order by points desc,approved_at,id)::int
      from (${weeklyScores}) scores`, [week]);
    return true;
  });
}
