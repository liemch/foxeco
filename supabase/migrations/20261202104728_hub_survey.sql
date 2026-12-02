alter table foxeco.rounds add column survey_on_hub boolean not null default false;

create table foxeco.survey_responses (
  round_id uuid not null references foxeco.rounds (id),
  id uuid not null,
  submitted_at timestamptz not null default statement_timestamp(),
  contact_email text check (char_length(contact_email) between 3 and 254),
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 16000),
  primary key (round_id, id)
);

alter table foxeco.survey_responses enable row level security;
revoke all on foxeco.survey_responses from public;
grant select, insert on foxeco.survey_responses to foxeco_runtime;
create policy runtime_read on foxeco.survey_responses for select to foxeco_runtime using (true);
create policy runtime_insert on foxeco.survey_responses for insert to foxeco_runtime with check (true);
