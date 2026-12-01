alter table foxeco.campaigns
  add column shared_rules text not null default '' check (char_length(shared_rules) <= 4000);

-- Historic rounds retain their data. Only a round assigned to a pilot week is shown in the new schedule.
alter table foxeco.rounds
  add column pilot_week smallint check (pilot_week between 1 and 3),
  add column survey_results text not null default '' check (char_length(survey_results) <= 2000),
  add constraint rounds_campaign_pilot_week_key unique (campaign_id, pilot_week);
