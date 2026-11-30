create schema foxeco;
revoke all on schema foxeco from public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'foxeco_runtime') then
    create role foxeco_runtime nologin;
  end if;
end;
$$;
grant usage on schema foxeco to foxeco_runtime;

create table foxeco.admin_users (
  user_id uuid primary key,
  active boolean not null default true
);

create table foxeco.campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  summary text not null default '',
  gold_budget integer not null default 5000 check (gold_budget >= 0),
  status text not null default 'draft' check (status in ('draft','published','closed')),
  submissions_enabled boolean not null default true
);

create table foxeco.rounds (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references foxeco.campaigns (id),
  name text not null check (char_length(name) between 1 and 100),
  goal text not null default '',
  rules text not null default '',
  awards text not null default '',
  announcement text not null default '',
  survey_url text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  gold_budget integer not null default 0 check (gold_budget >= 0),
  published_at timestamptz,
  check (ends_at > starts_at)
);

create table foxeco.posts (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references foxeco.rounds (id),
  author_name text not null check (char_length(author_name) between 1 and 60),
  author_browser_id uuid not null,
  manage_token_hash text not null,
  category text not null check (category in ('gui-hang','di-chung-xe')),
  body text not null check (char_length(body) between 10 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected','hidden')),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  approved_at timestamptz,
  moderation_note text,
  check (status <> 'approved' or approved_at is not null)
);
create index posts_round_status on foxeco.posts (round_id, status);
create index posts_approved on foxeco.posts (approved_at desc, id) where status = 'approved';

create table foxeco.post_media (
  id uuid primary key,
  post_id uuid references foxeco.posts (id),
  browser_id uuid not null,
  object_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  size_bytes integer not null check (size_bytes between 1 and 3145728),
  position integer not null default 0 check (position between 0 and 2),
  created_at timestamptz not null default clock_timestamp(),
  ready_at timestamptz,
  revoked_at timestamptz
);
create index post_media_post on foxeco.post_media (post_id, position) where revoked_at is null;
create index post_media_cleanup on foxeco.post_media (created_at) where post_id is null or revoked_at is not null;

create table foxeco.reactions (
  post_id uuid not null references foxeco.posts (id),
  browser_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (post_id, browser_id)
);
create index reactions_week on foxeco.reactions (post_id, created_at);

create table foxeco.weekly_rank_runs (
  week_start date primary key check (extract(isodow from week_start) = 1),
  finalized_at timestamptz not null default clock_timestamp(),
  actor_id uuid not null references foxeco.admin_users (user_id)
);

create table foxeco.weekly_rank_entries (
  week_start date not null references foxeco.weekly_rank_runs (week_start),
  post_id uuid not null references foxeco.posts (id),
  approved_at timestamptz not null,
  points integer not null check (points >= 0),
  rank integer not null check (rank between 1 and 10),
  primary key (week_start, rank),
  unique (week_start, post_id)
);

create table foxeco.round_results (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references foxeco.rounds (id),
  award_label text not null check (char_length(award_label) between 1 and 100),
  display_name text not null check (char_length(display_name) between 1 and 80),
  gold_amount integer not null check (gold_amount >= 0),
  published_at timestamptz
);

create table foxeco.moderation_audit (
  id bigint generated always as identity primary key,
  actor_id uuid not null references foxeco.admin_users (user_id),
  target_id uuid not null,
  action text not null,
  note text,
  created_at timestamptz not null default clock_timestamp()
);

create table foxeco.analytics (
  day date not null default (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date,
  round_id uuid not null references foxeco.rounds (id) on delete cascade,
  kind text not null check (kind in ('view','survey_click')),
  total bigint not null default 1 check (total > 0),
  primary key (day, round_id, kind)
);

create table foxeco.request_limits (
  scope text not null,
  subject text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (scope, subject, window_start)
);
create index request_limits_expiry on foxeco.request_limits (window_start);

do $$
declare relation text;
begin
  foreach relation in array array[
    'admin_users','campaigns','rounds','posts','post_media','reactions',
    'weekly_rank_runs','weekly_rank_entries','round_results','moderation_audit',
    'analytics','request_limits'
  ] loop
    execute format('alter table foxeco.%I enable row level security', relation);
    execute format('create policy runtime on foxeco.%I to foxeco_runtime using (true) with check (true)', relation);
  end loop;
end;
$$;

grant select on foxeco.admin_users to foxeco_runtime;
grant select, update on foxeco.campaigns to foxeco_runtime;
grant select, insert, update, delete on foxeco.rounds, foxeco.post_media, foxeco.round_results, foxeco.request_limits to foxeco_runtime;
grant select, insert, update on foxeco.posts, foxeco.analytics to foxeco_runtime;
grant select, insert on foxeco.reactions, foxeco.weekly_rank_runs, foxeco.weekly_rank_entries, foxeco.moderation_audit to foxeco_runtime;
grant usage on sequence foxeco.moderation_audit_id_seq to foxeco_runtime;

insert into foxeco.campaigns (id, title, summary)
values ('76d1eca0-8f42-4d08-ac30-39865dfa27a1', 'Sân chơi FoxEco tại ISC', 'Chia sẻ trải nghiệm Gửi Hàng và Đi Chung Xe trong FoxPro.');
