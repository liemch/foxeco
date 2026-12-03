create table foxeco.release_notes (
  id uuid primary key,
  version text not null check (char_length(version) between 1 and 40),
  title text not null check (char_length(title) between 1 and 120),
  released_on date not null,
  body text not null check (char_length(body) <= 10000),
  app_url text check (char_length(app_url) <= 2048),
  created_at timestamptz not null default statement_timestamp(),
  published_at timestamptz,
  check (published_at is null or body <> '')
);

create unique index release_notes_version_unique on foxeco.release_notes (lower(version));
create index release_notes_latest on foxeco.release_notes (released_on desc, created_at desc, id);

alter table foxeco.release_notes enable row level security;
revoke all on foxeco.release_notes from public;
grant select, insert, update on foxeco.release_notes to foxeco_runtime;
create policy runtime_read on foxeco.release_notes for select to foxeco_runtime using (true);
create policy runtime_insert on foxeco.release_notes for insert to foxeco_runtime with check (true);
create policy runtime_update on foxeco.release_notes for update to foxeco_runtime using (true) with check (true);
