create table foxeco.round_order_top (
  round_id uuid primary key references foxeco.rounds (id) on delete cascade,
  draft_id uuid not null,
  draft_window tstzrange not null,
  draft jsonb not null check (jsonb_typeof(draft) = 'object'),
  imported_at timestamptz not null default statement_timestamp(),
  publication_id uuid,
  published_draft_id uuid,
  publication_window tstzrange,
  entries jsonb check (jsonb_typeof(entries) = 'array' and jsonb_array_length(entries) > 0),
  published_at timestamptz,
  check (num_nonnulls(publication_id, published_draft_id, publication_window, entries, published_at) in (0, 5))
);

alter table foxeco.round_order_top enable row level security;
create policy runtime on foxeco.round_order_top to foxeco_runtime using (true) with check (true);
grant select, insert, update on foxeco.round_order_top to foxeco_runtime;
