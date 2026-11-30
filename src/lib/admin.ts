import { database, type Database } from "./db";
import { campaignId, cleanString, formsUrl, UserError, uuid } from "./config";

type Query = Parameters<Parameters<Database["transaction"]>[0]>[0];

function amount(form: FormData, key: string) {
  const value = cleanString(form, key, 10, 1);
  if (!/^\d{1,9}$/.test(value)) throw new UserError("Gold cần là số nguyên không âm.");
  return Number(value);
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

export async function saveCampaign(form: FormData, actor: string) {
  const title = cleanString(form, "title", 100, 1);
  const summary = cleanString(form, "summary", 1000);
  const status = form.get("status");
  const budget = amount(form, "budget");
  if (status !== "draft" && status !== "published" && status !== "closed") throw new UserError("Trạng thái chiến dịch chưa hợp lệ.");
  await database().transaction(async query => {
    await campaignLock(query);
    const [total] = await query<{ total: string }>(
      "select coalesce(sum(gold_budget),0)::text total from foxeco.rounds where campaign_id=$1", [campaignId]);
    if (Number(total.total) > budget) throw new UserError("Tổng ngân sách các đợt vượt quỹ chiến dịch.");
    await query("update foxeco.campaigns set title=$2,summary=$3,status=$4,gold_budget=$5,submissions_enabled=$6 where id=$1",
      [campaignId,title,summary,status,budget,form.get("submissions") === "on"]);
    await audit(query, actor, campaignId, "campaign_saved");
  });
}

export async function saveRound(form: FormData, actor: string) {
  const raw = form.get("id");
  const id = raw ? selectedId(form) : null;
  const name = cleanString(form, "name", 100, 1);
  const goal = cleanString(form, "goal", 1000);
  const rules = cleanString(form, "rules", 4000);
  const awards = cleanString(form, "awards", 2000);
  const announcement = cleanString(form, "announcement", 500);
  const survey = cleanString(form, "survey", 2048);
  const startsAt = vietnamTime(form, "start");
  const endsAt = vietnamTime(form, "end");
  const budget = amount(form, "budget");
  const url = survey ? formsUrl(survey) : null;
  if (survey && !url) throw new UserError("Dùng liên kết HTTPS từ Microsoft Forms.");
  if (startsAt >= endsAt) throw new UserError("Giờ kết thúc cần sau giờ mở.");
  const publish = form.get("published") === "on";
  await database().transaction(async query => {
    const campaign = await campaignLock(query);
    const [total] = await query<{ total: string }>(`
      select coalesce(sum(gold_budget),0)::text total from foxeco.rounds
      where campaign_id=$1 and id is distinct from $2::uuid`, [campaignId,id]);
    if (Number(total.total) + budget > campaign.gold_budget) throw new UserError("Ngân sách các đợt vượt quỹ chiến dịch.");
    if (id) {
      const [allocated] = await query<{ total: string }>(
        "select coalesce(sum(gold_amount),0)::text total from foxeco.round_results where round_id=$1", [id]);
      if (Number(allocated.total) > budget) throw new UserError("Ngân sách thấp hơn tổng Gold đã nhập cho đợt.");
    }
    const params = [campaignId,name,goal,rules,awards,announcement,url,startsAt.toISOString(),endsAt.toISOString(),budget,publish];
    const [row] = id ? await query<{ id: string }>(`
      update foxeco.rounds set name=$2,goal=$3,rules=$4,awards=$5,announcement=$6,survey_url=$7,
        starts_at=$8,ends_at=$9,gold_budget=$10,
        published_at=(case when $11::boolean then coalesce(published_at,clock_timestamp()) end)
      where id=$12 and campaign_id=$1 returning id`, [...params,id])
      : await query<{ id: string }>(`
        insert into foxeco.rounds (campaign_id,name,goal,rules,awards,announcement,survey_url,starts_at,ends_at,gold_budget,published_at)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,case when $11::boolean then clock_timestamp() end)
        returning id`, params);
    if (!row) throw new UserError("Không tìm thấy đợt thi.");
    await audit(query, actor, row.id, id ? "round_updated" : "round_created");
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
      returning id`, [id,campaignId]);
    if (!row) throw new UserError("Chỉ xóa được đợt nháp chưa có bài dự thi hoặc giải.");
    await audit(query, actor, id, "round_deleted");
  });
}

export async function moderate(form: FormData, actor: string) {
  const id = selectedId(form);
  const decision = form.get("decision");
  const note = cleanString(form, "note", 600);
  const version = form.get("version");
  if (decision !== "approved" && decision !== "rejected" && decision !== "hidden") throw new UserError("Thao tác duyệt chưa hợp lệ.");
  await database().transaction(async query => {
    const [post] = await query<{ status: string; updated_at: Date }>(
      "select status,updated_at from foxeco.posts where id=$1 for update", [id]);
    if (!post) throw new UserError("Không tìm thấy bài dự thi.");
    if (new Date(post.updated_at).toISOString() !== version) throw new UserError("Bài đã thay đổi. Tải lại trước khi duyệt.");
    if (post.status === decision) return;
    if (decision === "rejected" && post.status !== "pending") throw new UserError("Chỉ từ chối được bài chờ duyệt.");
    await query(`
      update foxeco.posts set status=$2,moderation_note=$3,updated_at=clock_timestamp(),
        approved_at=case when $2='approved' then clock_timestamp() else approved_at end where id=$1`, [id,decision,note || null]);
    await audit(query, actor, id, "post_" + decision, note || null);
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
    await campaignLock(query);
    const [round] = await query<{ gold_budget: number; published_at: Date | null }>(
      "select gold_budget,published_at from foxeco.rounds where id=$1 and campaign_id=$2 for update", [roundId,campaignId]);
    if (!round) throw new UserError("Không tìm thấy đợt thi.");
    if (publish && !round.published_at) throw new UserError("Cần công bố đợt thi trước khi công bố giải.");
    const [total] = await query<{ total: string }>(`
      select coalesce(sum(gold_amount),0)::text total from foxeco.round_results
      where round_id=$1 and id is distinct from $2::uuid`, [roundId,id]);
    if (Number(total.total) + gold > round.gold_budget) throw new UserError("Tổng Gold vượt ngân sách của đợt.");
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
