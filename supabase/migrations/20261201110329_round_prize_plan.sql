alter table foxeco.rounds
  add column prize_plan jsonb check (prize_plan is null or jsonb_typeof(prize_plan) = 'object');

update foxeco.rounds r
set rules = c.shared_rules
from foxeco.campaigns c
where r.campaign_id = c.id and r.pilot_week = 1
  and btrim(r.rules) = '' and btrim(c.shared_rules) <> '';
