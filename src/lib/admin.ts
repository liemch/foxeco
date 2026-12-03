import { database, type Query } from "./db";
import { defaultSurveyVersionId } from "./survey-questions";
import { momentPrizeBudget, roundPrizeBudget, type RoundPrizePlan } from "./campaign-awards";
import { campaignId, cleanString, formsUrl, techHubUrl, UserError, uuid } from "./config";
import { firstRoundHasEnded, getRounds, pilotWeeks, type PilotWeek } from "./content";

function amount(form: FormData, key: string) {
  return wholeNumber(cleanString(form, key, 10, 1));
}

function wholeNumber(value: FormDataEntryValue | undefined) {
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value)) throw new UserError("Số suất và Gold cần là số nguyên không âm.");
  return Number(value);
}

function readRoundPrizes(form: FormData): RoundPrizePlan | null {
  if (!form.has("top_prize_count")) return null;
  const top = { count: amount(form, "top_prize_count"), gold: amount(form, "top_prize_gold") };
  const feedback = { count: amount(form, "feedback_prize_count"), gold: amount(form, "feedback_prize_gold") };
  const titles = form.getAll("game_prize_title");
  const counts = form.getAll("game_prize_count");
  const amounts = form.getAll("game_prize_gold");
  if (titles.length !== counts.length || titles.length !== amounts.length) {
    throw new UserError("Điền đủ tên giải, số suất và Gold cho từng giải game.");
  }
  const game = titles.map((value, index) => {
    const title = typeof value === "string" ? value.trim() : "";
    if (!title || [...title].length > 100 || title.includes("\u0000")) {
      throw new UserError("Tên mỗi giải game cần từ 1 đến 100 ký tự.");
    }
    const count = wholeNumber(counts[index]);
    if (!count) throw new UserError("Giải game cần ít nhất một suất.");
    return { title, count, gold: wholeNumber(amounts[index]) };
  });
  if ([top, feedback, ...game].some(prize => prize.count > 0 && prize.gold === 0)) {
    throw new UserError("Giải có suất cần nhập số Gold lớn hơn 0.");
  }
  return { top, feedback, game };
}

function vietnamTime(form: FormData, name: string) {
  const raw = cleanString(form, name, 16, 16);
  const date = new Date(raw + ":00+07:00");
  if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(raw) || !Number.isFinite(date.valueOf()) ||
    new Date(date.valueOf() + 7 * 3_600_000).toISOString().slice(0, 16) !== raw) {
    throw new UserError("Thời gian cần hợp lệ theo giờ Việt Nam.");
  }
  return date;
}

function selectedId(form: FormData, name = "id") {
  const id = form.get(name);
  if (!uuid(id)) throw new UserError("Mục cần cập nhật không hợp lệ.");
  return id;
}

async function audit(query: Query, actor: string, target: string, action: string, note: string | null = null) {
  await query("insert into foxeco.moderation_audit (actor_id,target_id,action,note) values ($1,$2,$3,$4)",
    [actor,target,action,note]);
}

async function campaignLock(query: Query) {
  const [campaign] = await query<{ id: string; gold_budget: number }>(
    "select id,gold_budget from foxeco.campaigns where id=$1 for update", [campaignId]);
  if (!campaign) throw new UserError("Chưa có chiến dịch FoxEco.");
  return campaign;
}

async function pilotAllocations(query: Query, excludedRound: string | null = null, excludedResult: string | null = null) {
  const [total] = await query<{ weekly: string; moments: string }>(`
    select
      (select coalesce(sum(gold_budget),0)::text from foxeco.rounds
       where campaign_id=$1 and pilot_week is not null and id is distinct from $2::uuid) weekly,
      (select coalesce(sum(rr.gold_amount),0)::text from foxeco.round_results rr join foxeco.rounds r on r.id=rr.round_id
       where r.campaign_id=$1 and r.pilot_week is not null and rr.id is distinct from $3::uuid) moments`,
    [campaignId, excludedRound, excludedResult]);
  return { weekly: Number(total.weekly), moments: Number(total.moments) };
}

export async function saveCampaign(form: FormData, actor: string) {
  const title = cleanString(form, "title", 100, 1);
  const summary = cleanString(form, "summary", 1000);
  const sharedRules = form.has("shared_rules") ? cleanString(form, "shared_rules", 4000) : null;
  const status = form.get("status");
  const budget = amount(form, "budget");
  const hasPostingLink = form.has("participation_group_url");
  const postingLink = hasPostingLink ? cleanString(form, "participation_group_url", 2048) : "";
  const postingUrl = techHubUrl(postingLink);
  if (postingLink && !postingUrl) throw new UserError("Link đăng bài cần dùng HTTPS trên techhub.fpt.net.");
  if (status !== "draft" && status !== "published" && status !== "closed") throw new UserError("Trạng thái chiến dịch chưa hợp lệ.");
  await database().transaction(async query => {
    const campaign = await campaignLock(query);
    const allocations = await pilotAllocations(query);
    if (allocations.weekly + Math.max(momentPrizeBudget, allocations.moments) > budget && budget < campaign.gold_budget) {
      throw new UserError("Ngân sách các đợt và quỹ Khoảnh khắc vượt quỹ chiến dịch.");
    }
    await query(`
      update foxeco.campaigns set title=$2,summary=$3,status=$4,gold_budget=$5,
        participation_group_url=case when $7::boolean then $6 else participation_group_url end,
        shared_rules=coalesce($8,shared_rules) where id=$1`,
    [campaignId,title,summary,status,budget,postingUrl,hasPostingLink,sharedRules]);
    await audit(query, actor, campaignId, "campaign_saved");
  });
}

export async function saveRound(form: FormData, actor: string) {
  const raw = form.get("id");
  const id = raw ? selectedId(form) : null;
  const submittedWeek = form.get("pilot_week");
  const week = pilotWeeks.find(value => String(value) === submittedWeek);
  if (submittedWeek !== null && week === undefined) throw new UserError("Chọn đợt 1, 2 hoặc 3.");
  const name = cleanString(form, "name", 100, 1);
  const goal = cleanString(form, "goal", 1000);
  const rules = form.has("rules") ? cleanString(form, "rules", 4000) : null;
  const awards = form.has("awards") ? cleanString(form, "awards", 1500) : null;
  const prizePlan = readRoundPrizes(form);
  const announcement = cleanString(form, "announcement", 500);
  const survey = cleanString(form, "survey", 2048);
  const surveySource = form.get("survey_source");
  if (surveySource !== null && surveySource !== "hub" && surveySource !== "forms" && !uuid(surveySource)) {
    throw new UserError("Chọn hình thức khảo sát hợp lệ.");
  }
  const surveyVersionId = surveySource === "hub" ? defaultSurveyVersionId : uuid(surveySource) ? surveySource : null;
  const surveyOnHub = surveySource === null ? null : surveyVersionId !== null;
  const surveyResults = form.has("survey_results") ? cleanString(form, "survey_results", 2000) : null;
  const startsAt = vietnamTime(form, "start");
  const endsAt = vietnamTime(form, "end");
  const budget = amount(form, "budget");
  const url = survey ? formsUrl(survey) : null;
  if (survey && !url) throw new UserError("Dùng liên kết HTTPS từ Microsoft Forms.");
  if (startsAt >= endsAt) throw new UserError("Giờ kết thúc cần sau giờ mở.");
  const publish = form.get("published") === "on";
  await database().transaction(async query => {
    const campaign = await campaignLock(query);
    if (surveyVersionId && !(await query("select 1 from foxeco.survey_template_versions where id=$1", [surveyVersionId])).length) {
      throw new UserError("Không tìm thấy bộ khảo sát đã chọn.");
    }
    const [existing] = id ? await query<{ pilot_week: PilotWeek | null; gold_budget: number; prize_plan: RoundPrizePlan | null }>(
      "select pilot_week,gold_budget,prize_plan from foxeco.rounds where id=$1 and campaign_id=$2", [id,campaignId]) : [];
    if (id && !existing) throw new UserError("Không tìm thấy đợt thi.");
    const pilotWeek = week ?? existing?.pilot_week ?? null;
    if (pilotWeek !== null) {
      const planned = prizePlan ?? existing?.prize_plan;
      if (planned && roundPrizeBudget(planned) > budget) {
        throw new UserError("Tổng Gold của các giải vượt ngân sách của đợt.");
      }
      if (endsAt.valueOf() - startsAt.valueOf() > 14 * 24 * 3_600_000) {
        throw new UserError("Một đợt thi có thời lượng tối đa 14 ngày.");
      }
      const [conflict] = await query<{ pilot_week: PilotWeek }>(`
        select pilot_week from foxeco.rounds
        where campaign_id=$1 and id is distinct from $2::uuid and pilot_week is not null
          and (pilot_week=$3 or (pilot_week<$3 and ends_at>$4) or (pilot_week>$3 and starts_at<$5)
            or date_trunc('week', starts_at at time zone 'Asia/Ho_Chi_Minh') =
               date_trunc('week', $4::timestamptz at time zone 'Asia/Ho_Chi_Minh'))
        order by pilot_week limit 1`, [campaignId,id,pilotWeek,startsAt.toISOString(),endsAt.toISOString()]);
      if (conflict) throw new UserError(`Kiểm tra thứ tự hoặc lịch bị trùng với đợt ${conflict.pilot_week}.`);
      const allocations = await pilotAllocations(query, id);
      const doesNotIncreaseBudget = existing?.pilot_week != null && budget <= existing.gold_budget;
      if (!doesNotIncreaseBudget && allocations.weekly + budget + Math.max(momentPrizeBudget, allocations.moments) > campaign.gold_budget) {
        throw new UserError("Ngân sách các đợt và quỹ Khoảnh khắc vượt quỹ chiến dịch.");
      }
    } else {
      const [total] = await query<{ total: string }>(`
        select coalesce(sum(gold_budget),0)::text total from foxeco.rounds
        where campaign_id=$1 and pilot_week is null and id is distinct from $2::uuid`, [campaignId,id]);
      if (Number(total.total) + budget > campaign.gold_budget) throw new UserError("Ngân sách vượt quỹ chiến dịch.");
      if (id) {
        const [allocated] = await query<{ total: string }>(
          "select coalesce(sum(gold_amount),0)::text total from foxeco.round_results where round_id=$1", [id]);
        if (Number(allocated.total) > budget) throw new UserError("Ngân sách thấp hơn tổng Gold đã nhập cho đợt.");
      }
    }
    const params = [campaignId,name,goal,rules,announcement,url,startsAt.toISOString(),endsAt.toISOString(),budget,publish,
      pilotWeek,surveyResults,awards,prizePlan ? JSON.stringify(prizePlan) : null,surveyOnHub,surveyVersionId];
    const [row] = id ? await query<{ id: string }>(`
      update foxeco.rounds set name=$2,goal=$3,rules=coalesce($4,rules),announcement=$5,survey_url=$6,
        starts_at=$7,ends_at=$8,gold_budget=$9,pilot_week=$11,survey_results=coalesce($12,survey_results),awards=coalesce($13,awards),
        published_at=(case when $10::boolean then coalesce(published_at,clock_timestamp()) end),
        prize_plan=coalesce($14::jsonb,prize_plan),survey_on_hub=coalesce($15,survey_on_hub),
        survey_version_id=case when $15 is null then survey_version_id else $16 end
      where id=$17 and campaign_id=$1 returning id`, [...params,id])
      : await query<{ id: string }>(`
        insert into foxeco.rounds (campaign_id,name,goal,rules,announcement,survey_url,starts_at,ends_at,gold_budget,published_at,pilot_week,survey_results,awards,prize_plan,survey_on_hub,survey_version_id)
        values ($1,$2,$3,coalesce($4,''),$5,$6,$7,$8,$9,case when $10::boolean then clock_timestamp() end,$11,coalesce($12,''),coalesce($13,''),$14::jsonb,coalesce($15,false),$16)
        returning id`, params);
    if (!row) throw new UserError("Không tìm thấy đợt thi.");
    await audit(query, actor, row.id, id ? "round_updated" : "round_created");
  });
}

export async function saveAwardsArticle(form: FormData, actor: string) {
  const title = cleanString(form, "title", 150, 1);
  const body = cleanString(form, "body", 8000);
  const publish = form.get("published") === "on";
  await database().transaction(async query => {
    await campaignLock(query);
    if (publish && !body) {
      const [result] = await query(`
        select 1 from foxeco.round_results rr join foxeco.rounds r on r.id=rr.round_id
        where r.campaign_id=$1 and r.pilot_week = 1
          and rr.published_at <= statement_timestamp() and r.published_at <= statement_timestamp()
        limit 1`, [campaignId]);
      if (!result) throw new UserError("Thêm nội dung bài viết hoặc công bố ít nhất một giải Gold trước.");
    }
    if (publish && !firstRoundHasEnded(await getRounds(false, query))) {
      throw new UserError("Chỉ công bố kết quả Khoảnh khắc sau khi Đợt 1 kết thúc.");
    }
    await query(`
      update foxeco.campaigns set awards_article_title=$2,awards_article_body=$3,
        awards_article_published_at=case when $4::boolean then coalesce(awards_article_published_at,clock_timestamp()) end
      where id=$1`, [campaignId,title,body,publish]);
    await audit(query, actor, campaignId, publish ? "awards_article_published" : "awards_article_draft_saved");
  });
}

export async function deleteRound(form: FormData, actor: string) {
  const id = selectedId(form);
  await database().transaction(async query => {
    await campaignLock(query);
    const [row] = await query<{ id: string }>(`
      delete from foxeco.rounds r where r.id=$1 and r.campaign_id=$2 and r.published_at is null
        and not exists(select from foxeco.posts p where p.round_id=r.id)
        and not exists(select from foxeco.round_results rr where rr.round_id=r.id)
        and not exists(select from foxeco.survey_responses sr where sr.round_id=r.id)
      returning id`, [id,campaignId]);
    if (!row) throw new UserError("Chỉ xóa được đợt nháp chưa có bài dự thi, giải hoặc phản hồi khảo sát.");
    await audit(query, actor, id, "round_deleted");
  });
}

export async function saveResult(form: FormData, actor: string) {
  const id = form.get("id") ? selectedId(form) : null;
  const roundId = selectedId(form, "roundId");
  const label = cleanString(form, "award", 100, 1);
  const name = cleanString(form, "winner", 80, 1);
  const gold = amount(form, "gold");
  const publish = form.get("published") === "on";
  if (publish && form.get("verified") !== "on") throw new UserError("Vui lòng xác nhận đã đối soát người nhận.");
  await database().transaction(async query => {
    const campaign = await campaignLock(query);
    const [round] = await query<{ gold_budget: number; published_at: Date | null; pilot_week: PilotWeek | null }>(
      "select gold_budget,published_at,pilot_week from foxeco.rounds where id=$1 and campaign_id=$2 for update", [roundId,campaignId]);
    if (!round) throw new UserError("Không tìm thấy đợt thi.");
    if (!id && round.pilot_week !== null && round.pilot_week !== 1) {
      throw new UserError("Giải Khoảnh khắc thuộc Đợt 1.");
    }
    if (publish && !round.published_at) throw new UserError("Cần công bố đợt thi trước khi công bố giải.");
    if (round.pilot_week !== null) {
      const allocations = await pilotAllocations(query, null, id);
      const limit = Math.min(momentPrizeBudget, campaign.gold_budget - allocations.weekly);
      if (allocations.moments + gold > limit) throw new UserError("Tổng Gold vượt quỹ giải Khoảnh khắc của chiến dịch.");
    } else {
      const [total] = await query<{ total: string }>(`
        select coalesce(sum(gold_amount),0)::text total from foxeco.round_results
        where round_id=$1 and id is distinct from $2::uuid`, [roundId,id]);
      if (Number(total.total) + gold > round.gold_budget) throw new UserError("Tổng Gold vượt ngân sách của đợt.");
    }
    const params = [roundId,label,name,gold,publish];
    const [row] = id ? await query<{ id: string }>(`
      update foxeco.round_results set award_label=$2,display_name=$3,gold_amount=$4,
        published_at=case when $5::boolean then coalesce(published_at,clock_timestamp()) end
      where id=$6 and round_id=$1 returning id`, [...params,id])
      : await query<{ id: string }>(`
        insert into foxeco.round_results (round_id,award_label,display_name,gold_amount,published_at)
        values ($1,$2,$3,$4,case when $5::boolean then clock_timestamp() end) returning id`, params);
    if (!row) throw new UserError("Không tìm thấy giải của đợt.");
    await audit(query, actor, row.id, publish ? "result_published" : "result_draft_saved");
  });
}

export async function deleteResult(form: FormData, actor: string) {
  const id = selectedId(form);
  await database().transaction(async query => {
    await campaignLock(query);
    const [row] = await query<{ id: string }>(
      "delete from foxeco.round_results where id=$1 and published_at is null returning id", [id]);
    if (!row) throw new UserError("Chỉ xóa được giải đang ở trạng thái nháp.");
    await audit(query, actor, row.id, "result_deleted");
  });
}
