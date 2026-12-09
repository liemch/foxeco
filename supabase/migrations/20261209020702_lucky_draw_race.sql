create table foxeco.lucky_draws (
  owner_id uuid primary key references foxeco.admin_users (user_id) on delete cascade,
  id uuid not null,
  names text[] not null check (cardinality(names) between 1 and 1000),
  winners integer[] not null default '{}',
  check (
    cardinality(winners) <= cardinality(names)
    and 0 <= all(winners)
    and cardinality(names) > all(winners)
  )
);

alter table foxeco.lucky_draws enable row level security;
create policy runtime on foxeco.lucky_draws to foxeco_runtime using (true) with check (true);
grant select, insert, update on foxeco.lucky_draws to foxeco_runtime;
