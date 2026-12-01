alter table foxeco.campaigns
  add column participation_group_url text,
  add column awards_article_title text not null default 'Công bố giải thưởng Khoảnh khắc FoxEco',
  add column awards_article_body text not null default '',
  add column awards_article_published_at timestamptz;

-- Preserve the visibility of results published before the article was introduced.
update foxeco.campaigns as campaign
set awards_article_published_at = published.first_published
from (
  select r.campaign_id, min(rr.published_at) first_published
  from foxeco.round_results rr join foxeco.rounds r on r.id=rr.round_id
  where rr.published_at <= statement_timestamp() and r.published_at <= statement_timestamp()
  group by r.campaign_id
) as published
where campaign.id = published.campaign_id;

-- Keep the legacy posts, media, reactions and rankings available for archival reads.
revoke insert, update, delete, truncate on
  foxeco.posts, foxeco.post_media, foxeco.reactions,
  foxeco.weekly_rank_runs, foxeco.weekly_rank_entries from foxeco_runtime;

do $$
declare relation text;
begin
  foreach relation in array array['posts','post_media','reactions','weekly_rank_runs','weekly_rank_entries'] loop
    execute format('drop policy runtime on foxeco.%I', relation);
    execute format('create policy runtime_read on foxeco.%I for select to foxeco_runtime using (true)', relation);
  end loop;
end;
$$;

create table foxeco.forum_weekly_top (
  week_start date primary key check (extract(isodow from week_start) = 1),
  entries jsonb not null check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) between 1 and 10),
  updated_at timestamptz not null default statement_timestamp(),
  updated_by uuid not null references foxeco.admin_users (user_id),
  withdrawn_at timestamptz,
  withdrawn_by uuid references foxeco.admin_users (user_id),
  check ((withdrawn_at is null) = (withdrawn_by is null))
);

alter table foxeco.forum_weekly_top enable row level security;
create policy runtime on foxeco.forum_weekly_top to foxeco_runtime using (true) with check (true);
grant select, insert, update on foxeco.forum_weekly_top to foxeco_runtime;
