import { database, type Query } from "./db";
import { campaignId } from "./config";
import type { RoundPrizePlan } from "./campaign-awards";

export type Campaign = {
  id: string; title: string; summary: string; gold_budget: number;
  status: "draft" | "published" | "closed"; participation_group_url: string | null; shared_rules: string;
  awards_article_title: string; awards_article_body: string; awards_article_published_at: Date | null;
};
export type Round = {
  id: string; name: string; goal: string; rules: string; announcement: string;
  survey_url: string | null; survey_on_hub: boolean; starts_at: Date; ends_at: Date; gold_budget: number; published_at: Date | null;
  survey_version_id: string | null; survey_title: string | null; survey_version: number | null;
  pilot_week: PilotWeek | null; awards: string; survey_results: string;
  prize_plan: RoundPrizePlan | null;
};
export type Result = {
  id: string; round_id: string; display_name: string; award_label: string;
  gold_amount: number; published_at: Date | null;
};

export async function getCampaign() {
  const [campaign] = await database().query<Campaign>("select * from foxeco.campaigns where id=$1", [campaignId]);
  return campaign;
}

export const pilotWeeks = [1, 2, 3] as const;
export type PilotWeek = typeof pilotWeeks[number];

export const published = `
  r.published_at <= statement_timestamp() and c.status in ('published','closed')
  and (r.pilot_week is null or r.pilot_week = 1 or exists (
    select 1 from foxeco.rounds first_round
    where first_round.campaign_id = r.campaign_id and first_round.pilot_week = 1
      and first_round.published_at <= statement_timestamp()
      and first_round.ends_at <= statement_timestamp()
  ))`;
const publicPilotWeek = published + " and r.pilot_week is not null";

export async function getRounds(admin = false, query: Query = database().query) {
  return query<Round>(`
    select r.id, r.name, r.goal, r.rules, r.announcement, r.survey_url, r.survey_on_hub, r.survey_version_id,
      v.title as survey_title,v.version as survey_version,r.starts_at,r.ends_at,r.gold_budget,r.published_at,r.pilot_week,r.awards,r.prize_plan,
      case when $2 or r.ends_at <= statement_timestamp() then r.survey_results else '' end as survey_results
    from foxeco.rounds r join foxeco.campaigns c on c.id = r.campaign_id
    left join foxeco.survey_template_versions v on v.id=r.survey_version_id
    where c.id=$1 ${admin ? "" : "and " + publicPilotWeek}
    order by r.pilot_week, r.starts_at, r.id`, [campaignId,admin]);
}

export function roundStatus(round: Round, now = new Date()) {
  if (new Date(round.starts_at) > now) return "upcoming";
  if (new Date(round.ends_at) <= now) return "ended";
  return "open";
}

export function pilotHasEnded(rounds: Round[], now = new Date()) {
  return pilotWeeks.every(week => rounds.some(round => round.pilot_week === week && roundStatus(round, now) === "ended"));
}

export function firstRoundHasEnded(rounds: Round[], now = new Date()) {
  return rounds.some(round => round.pilot_week === 1 && roundStatus(round, now) === "ended");
}

export type MinigamePhase =
  | { kind: "open" | "upcoming"; round: Round }
  | { kind: "unpublished" | "between" | "ended"; round?: undefined };

export function minigamePhase(rounds: Round[], closed: boolean, now = new Date()): MinigamePhase {
  if (closed || pilotHasEnded(rounds, now)) return { kind: "ended" };
  const active = rounds.find(round => roundStatus(round, now) === "open");
  if (active) return { kind: "open", round: active };
  const next = rounds.find(round => roundStatus(round, now) === "upcoming");
  if (next) return { kind: "upcoming", round: next };
  return { kind: rounds.length ? "between" : "unpublished" };
}

export async function getResults(admin = false) {
  return database().query<Result>(`
    select rr.* from foxeco.round_results rr
    join foxeco.rounds r on r.id=rr.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where c.id=$1 ${admin ? "" : "and " + published + " and r.pilot_week = 1 and rr.published_at <= statement_timestamp()"}
    order by r.starts_at desc, rr.published_at desc nulls first, rr.id`, [campaignId]);
}

export async function getPublishedAwardsArticle(campaign: Campaign | undefined, rounds: Round[]) {
  const publishedAt = campaign?.awards_article_published_at;
  const now = new Date();
  if (!campaign || campaign.status === "draft" || !publishedAt || new Date(publishedAt) > now || !firstRoundHasEnded(rounds, now)) {
    return null;
  }
  const results = await getResults();
  const body = campaign.awards_article_body;
  if (!body && !results.length) return null;
  return { title: campaign.awards_article_title, body, publishedAt: new Date(publishedAt), results };
}

export async function legacyPostRound(id: string) {
  const [row] = await database().query<{ round_id: string }>(`
    select p.round_id from foxeco.posts p
    join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where p.id=$1 and c.id=$2 and ${publicPilotWeek}`, [id, campaignId]);
  return row?.round_id;
}

export async function getAnalytics() {
  return database().query<{ id: string; name: string; views: string; survey_clicks: string }>(`
    select r.id,r.name,
      coalesce((select sum(total) from foxeco.analytics a where a.round_id=r.id and a.kind='view'),0)::text views,
      coalesce((select sum(total) from foxeco.analytics a where a.round_id=r.id and a.kind='survey_click'),0)::text survey_clicks
    from foxeco.rounds r where r.campaign_id=$1 order by r.starts_at`, [campaignId]);
}

export async function recordEvent(id: string, kind: "view" | "survey_click") {
  await database().query(`
    insert into foxeco.analytics (round_id,kind)
    select r.id,$2 from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and ${publicPilotWeek}
    on conflict (day,round_id,kind) do update set total=foxeco.analytics.total+1`, [id, kind]);
}
