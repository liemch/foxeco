import { database } from "./db";
import { campaignId, type Category } from "./config";

export type Campaign = {
  id: string; title: string; summary: string; gold_budget: number;
  status: "draft" | "published" | "closed"; submissions_enabled: boolean;
};
export type Round = {
  id: string; name: string; goal: string; rules: string; awards: string; announcement: string;
  survey_url: string | null; starts_at: Date; ends_at: Date; gold_budget: number; published_at: Date | null;
  accepting: boolean;
};
export type Result = {
  id: string; round_id: string; display_name: string; award_label: string;
  gold_amount: number; published_at: Date | null;
};

export async function getCampaign() {
  const [campaign] = await database().query<Campaign>("select * from foxeco.campaigns where id=$1", [campaignId]);
  return campaign;
}

export const published = "r.published_at <= statement_timestamp() and c.status in ('published','closed')";
export const roundOpen = "c.status='published' and r.published_at <= statement_timestamp() and r.starts_at <= statement_timestamp() and r.ends_at > statement_timestamp()";

export async function getRounds(admin = false) {
  return database().query<Round>(`
    select r.id, r.name, r.goal, r.rules, r.awards, r.announcement, r.survey_url, r.starts_at, r.ends_at,
      r.gold_budget, r.published_at, coalesce((${roundOpen}) and c.submissions_enabled, false) accepting
    from foxeco.rounds r join foxeco.campaigns c on c.id = r.campaign_id
    where c.id=$1 ${admin ? "" : "and " + published}
    order by r.starts_at, r.id`, [campaignId]);
}

export function roundStatus(round: Round, now = new Date()) {
  if (new Date(round.starts_at) > now) return "upcoming";
  if (new Date(round.ends_at) <= now) return "ended";
  return "open";
}

export async function getResults(admin = false) {
  return database().query<Result>(`
    select rr.* from foxeco.round_results rr
    join foxeco.rounds r on r.id=rr.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where c.id=$1 ${admin ? "" : "and " + published + " and rr.published_at <= statement_timestamp()"}
    order by r.starts_at desc, rr.published_at desc nulls first, rr.id`, [campaignId]);
}

export type PublicPost = {
  id: string; round_id: string; round_name: string; author_name: string;
  category: Category; body: string; approved_at: Date; media_ids: string[];
  hearts: number; liked: boolean; own: boolean;
};
export type ManagedPost = {
  id: string; round_id: string; author_name: string; category: Category; body: string;
  status: "pending" | "approved" | "rejected" | "hidden"; created_at: Date;
  updated_at: Date; moderation_note: string | null; media_ids: string[];
};
export type AdminPost = ManagedPost & { round_name: string };

const postFields = "p.id,p.round_id,p.author_name,p.category,p.body,p.status,p.created_at,p.updated_at,p.moderation_note";
const mediaIds = "array(select m.id from foxeco.post_media m where m.post_id=p.id and m.revoked_at is null order by m.position,m.id) media_ids";

export async function getFeed(browser: string | null, roundId: string | null, category: Category | null, page: number) {
  const rows = await database().query<PublicPost>(`
    select p.id,p.round_id,r.name round_name,p.author_name,p.category,p.body,p.approved_at,${mediaIds},
      (select count(*)::int from foxeco.reactions h where h.post_id=p.id) hearts,
      exists (select from foxeco.reactions h where h.post_id=p.id and h.browser_id=$1::uuid) liked,
      coalesce(p.author_browser_id=$1::uuid,false) own
    from foxeco.posts p join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where p.status='approved' and ${published}
      and ($2::uuid is null or p.round_id=$2) and ($3::text is null or p.category=$3)
    order by p.approved_at desc,p.id limit 13 offset $4`, [browser, roundId, category, (page - 1) * 12]);
  return { posts: rows.slice(0, 12), more: rows.length > 12 };
}

export async function getAdminPosts(status: string, page: number) {
  const rows = await database().query<AdminPost>(`
    select ${postFields},r.name round_name,${mediaIds}
    from foxeco.posts p join foxeco.rounds r on r.id=p.round_id
    where p.status=$1
    order by case when $1='pending' then p.updated_at end asc, p.updated_at desc,p.id
    limit 13 offset $2`, [status, (page - 1) * 12]);
  return { posts: rows.slice(0, 12), more: rows.length > 12 };
}

export async function getManagedPost(id: string, tokenHash: string) {
  const [post] = await database().query<ManagedPost>(`
    select ${postFields},${mediaIds}
    from foxeco.posts p where p.id=$1 and p.manage_token_hash=$2`, [id, tokenHash]);
  return post ?? null;
}

export async function getAnalytics() {
  return database().query<{ id: string; name: string; views: string; survey_clicks: string; approved: number; pending: number }>(`
    select r.id,r.name,
      coalesce((select sum(total) from foxeco.analytics a where a.round_id=r.id and a.kind='view'),0)::text views,
      coalesce((select sum(total) from foxeco.analytics a where a.round_id=r.id and a.kind='survey_click'),0)::text survey_clicks,
      (select count(*)::int from foxeco.posts p where p.round_id=r.id and p.status='approved') approved,
      (select count(*)::int from foxeco.posts p where p.round_id=r.id and p.status='pending') pending
    from foxeco.rounds r where r.campaign_id=$1 order by r.starts_at`, [campaignId]);
}

export async function recordEvent(id: string, kind: "view" | "survey_click") {
  await database().query(`
    insert into foxeco.analytics (round_id,kind)
    select r.id,$2 from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and ${published}
    on conflict (day,round_id,kind) do update set total=foxeco.analytics.total+1`, [id, kind]);
}
