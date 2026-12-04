import { randomUUID } from "node:crypto";
import { campaignId, UserError, uuid } from "./config";
import { published } from "./content";
import { database, type Query } from "./db";
import { orderFileLimit, rankOrderCsv, type OrderEntry, type OrderReview } from "./order-ranking";

type Period = { id: string; starts_at: Date; ends_at: Date };
type Review = {
  draft_id: string; draft: OrderReview; imported_at: Date; current_window: boolean;
  publication_id: string | null; published_draft_id: string | null; published_at: Date | null; public_window: boolean | null;
  published_count: number | null;
};
export type PublishedOrderTop = Period & { entries: OrderEntry[]; published_at: Date };
type Upload = { combined: FormDataEntryValue | null } |
  { delivery: FormDataEntryValue | null; carpool: FormDataEntryValue | null };

const roundWhere = "r.campaign_id=$1 and r.pilot_week=1";
const currentWindow = "tstzrange(r.starts_at,r.ends_at,'[)')";

export async function getOrderTopReview(roundId: string) {
  const [review] = await database().query<Review>(`
    select t.draft_id, t.draft, t.imported_at, t.draft_window=${currentWindow} current_window,
      t.publication_id, t.published_draft_id, t.published_at, t.publication_window=${currentWindow} public_window,
      jsonb_array_length(t.entries) published_count
    from foxeco.round_order_top t join foxeco.rounds r on r.id=t.round_id
    where ${roundWhere} and r.id=$2`, [campaignId, roundId]);
  return review ?? null;
}

export async function getPublishedOrderTop() {
  const [top] = await database().query<PublishedOrderTop>(`
    select r.id, r.starts_at, r.ends_at, t.entries, t.published_at
    from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    join foxeco.round_order_top t on t.round_id=r.id
    where ${roundWhere} and ${published} and t.publication_window=${currentWindow}`, [campaignId]);
  return top ?? null;
}

async function audit(query: Query, actor: string, roundId: string, action: string, revision: string) {
  await query("insert into foxeco.moderation_audit (actor_id,target_id,action,note) values ($1,$2,$3,$4)",
    [actor, roundId, action, revision]);
}

function requireFile(file: FormDataEntryValue | null, label: string) {
  if (typeof file === "string" || !file?.size) throw new UserError(`Chọn ${label} để đối soát.`);
  return file;
}

function optionalFile(file: FormDataEntryValue | null, label: string) {
  if (file === "" || (typeof file !== "string" && !file?.size)) return null;
  return requireFile(file, label);
}

async function readCsv(file: File, label: string) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new UserError(`Lưu ${label} dưới dạng CSV UTF-8 rồi thử lại.`);
  }
}

async function readUpload(upload: Upload) {
  if ("combined" in upload) {
    const file = requireFile(upload.combined, "tệp CSV gộp");
    if (file.size > orderFileLimit) throw new UserError("Tệp CSV cần nhỏ hơn hoặc bằng 900 KB.");
    return readCsv(file, "tệp CSV gộp");
  }
  const delivery = optionalFile(upload.delivery, "tệp Giao hàng");
  const carpool = optionalFile(upload.carpool, "tệp Đi chung xe");
  if (!delivery && !carpool) throw new UserError("Chọn ít nhất một tệp Giao hàng hoặc Đi chung xe.");
  if ((delivery?.size ?? 0) + (carpool?.size ?? 0) > orderFileLimit) {
    throw new UserError("Tổng dung lượng tệp tải lên cần nhỏ hơn hoặc bằng 900 KB.");
  }
  const [deliveryCsv, carpoolCsv] = await Promise.all([
    delivery ? readCsv(delivery, "tệp Giao hàng") : null,
    carpool ? readCsv(carpool, "tệp Đi chung xe") : null,
  ]);
  return { delivery: deliveryCsv, carpool: carpoolCsv };
}

export async function importOrderTop(upload: Upload, actor: string) {
  const [period] = await database().query<Period>(`
    select r.id,r.starts_at,r.ends_at from foxeco.rounds r where ${roundWhere}`, [campaignId]);
  if (!period) throw new UserError("Cần cấu hình lịch Đợt 1 trước khi tải tệp.");
  const review = rankOrderCsv(await readUpload(upload), period);

  await database().transaction(async query => {
    const [sameWindow] = await query(`
      select r.id from foxeco.rounds r where ${roundWhere} and r.id=$2 and r.starts_at=$3 and r.ends_at=$4
      for share`, [campaignId, period.id, period.starts_at, period.ends_at]);
    if (!sameWindow) throw new UserError("Lịch Đợt 1 vừa thay đổi. Vui lòng tải lại tệp.");
    const revision = randomUUID();
    await query(`
      insert into foxeco.round_order_top (round_id,draft_id,draft_window,draft)
      values ($1,$2,tstzrange($3,$4,'[)'),$5::jsonb)
      on conflict (round_id) do update set draft_id=excluded.draft_id, draft_window=excluded.draft_window,
        draft=excluded.draft, imported_at=excluded.imported_at`,
    [period.id, revision, period.starts_at, period.ends_at, JSON.stringify(review)]);
    await audit(query, actor, period.id, "order_top_csv_imported", revision);
  });
}

export async function publishOrderTop(revision: unknown, actor: string) {
  if (!uuid(revision)) throw new UserError("Bản nháp cần duyệt không hợp lệ.");
  await database().transaction(async query => {
    const [round] = await query<{ id: string }>(`
      select r.id from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
      where ${roundWhere} and ${published} for share of c,r`, [campaignId]);
    if (!round) throw new UserError("Cần công bố chiến dịch và lịch Đợt 1 trước khi công bố Top.");
    const [review] = await query<Pick<Review, "draft_id" | "draft" | "current_window" | "published_draft_id" | "public_window" | "published_count">>(`
      select t.draft_id, t.draft, t.draft_window=${currentWindow} current_window,
        t.published_draft_id, t.publication_window=${currentWindow} public_window, jsonb_array_length(t.entries) published_count
      from foxeco.round_order_top t join foxeco.rounds r on r.id=t.round_id
      where t.round_id=$1 for update of t`, [round.id]);
    if (!review || review.draft_id !== revision) throw new UserError("Đã có bản nháp mới. Mở lại bảng để duyệt.");
    if (!review.current_window) throw new UserError("Lịch Đợt 1 đã đổi. Vui lòng tải lại tệp.");
    const entries: OrderEntry[] = review.draft.entries
      .map(({ rank, name, orders, delivery, carpool }) => ({ rank, name, orders, delivery, carpool }));
    if (!entries.length) throw new UserError("Bản nháp chưa có giao dịch hợp lệ để công bố.");
    if (review.published_draft_id === revision && review.public_window && review.published_count === entries.length) return;
    const publication = randomUUID();
    await query(`
      update foxeco.round_order_top
      set publication_id=$2, published_draft_id=draft_id, publication_window=draft_window,
        entries=$3::jsonb, published_at=statement_timestamp()
      where round_id=$1`, [round.id, publication, JSON.stringify(entries)]);
    await audit(query, actor, round.id, "order_top_csv_published", revision);
  });
}

export async function withdrawOrderTop(publication: unknown, actor: string) {
  if (!uuid(publication)) throw new UserError("Bản công bố cần gỡ không hợp lệ.");
  await database().transaction(async query => {
    const [row] = await query<{ round_id: string }>(`
      update foxeco.round_order_top t
      set publication_id=null, published_draft_id=null, publication_window=null, entries=null, published_at=null
      from foxeco.rounds r where r.id=t.round_id and ${roundWhere} and t.publication_id=$2
      returning t.round_id`, [campaignId, publication]);
    if (!row) throw new UserError("Bản Top đã thay đổi. Mở lại bảng trước khi gỡ.");
    await audit(query, actor, row.round_id, "order_top_csv_withdrawn", publication);
  });
}
