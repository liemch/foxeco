import { randomBytes, randomUUID } from "node:crypto";
import { database, type Database } from "./db";
import { campaignId, categories, cleanString, UserError, uuid } from "./config";
import { getManagedPost, published, roundOpen } from "./content";
import { hashToken, limitRequest } from "./session";

type Run = Parameters<Database["transaction"]>[0];
type Query = Parameters<Run>[0];

export function validToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function parsePost(data: FormData) {
  const author = cleanString(data, "author", 60, 1);
  const body = cleanString(data, "body", 2000, 10);
  const category = data.get("category");
  const roundId = data.get("roundId");
  if (typeof category !== "string" || !Object.hasOwn(categories, category) || !uuid(roundId)) {
    throw new UserError("Vui lòng chọn đợt thi và tính năng.");
  }
  const media = data.getAll("media");
  if (media.length > 3 || new Set(media).size !== media.length || !media.every(uuid)) {
    throw new UserError("Bài dự thi có thể đính kèm tối đa 3 ảnh.");
  }
  if (data.get("publicConsent") !== "on") throw new UserError("Vui lòng xác nhận đồng ý công khai bài sau khi được duyệt.");
  return { author, body, category, roundId, media };
}

async function assertRoundOpen(query: Query, roundId: string) {
  await query("select id from foxeco.campaigns where id=$1 for share", [campaignId]);
  const [row] = await query(`
    select r.id from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and c.id=$2 and (${roundOpen}) and c.submissions_enabled for share of r`, [roundId, campaignId]);
  if (!row) throw new UserError("Đợt thi hiện chưa nhận bài.");
}

async function updateMedia(query: Query, post: string, media: string[], browser: string) {
  const rows = await query<{ id: string }>(`
    select m.id from foxeco.post_media m
    where m.id=any($1::uuid[]) and m.revoked_at is null and m.ready_at is not null
      and (m.post_id=$2 or (m.post_id is null and m.browser_id=$3 and m.created_at > clock_timestamp()-interval '2 hours'))
    order by m.id for update`, [media, post, browser]);
  if (rows.length !== media.length) throw new UserError("Phiên tải ảnh đã hết hạn. Vui lòng chọn ảnh lại.");
  await query(`
    update foxeco.post_media set revoked_at=clock_timestamp()
    where post_id=$1 and revoked_at is null and not (id=any($2::uuid[]))`, [post, media]);
  await query(`
    update foxeco.post_media set post_id=$1,position=list.ordinality-1
    from unnest($2::uuid[]) with ordinality as list(id,ordinality)
    where foxeco.post_media.id=list.id`, [post, media]);
}

export async function submitPost(data: FormData, browser: string) {
  const item = parsePost(data);
  await limitRequest("submit", browser, 5, 60);
  const id = randomUUID();
  const token = randomBytes(32).toString("base64url");
  await database().transaction(async query => {
    await assertRoundOpen(query, item.roundId);
    await query(`
      insert into foxeco.posts (id,round_id,author_name,author_browser_id,manage_token_hash,category,body)
      values ($1,$2,$3,$4,$5,$6,$7)`, [id,item.roundId,item.author,browser,hashToken(token),item.category,item.body]);
    await updateMedia(query, id, item.media, browser);
  });
  return { id, token };
}

export async function updatePost(id: string, token: string, data: FormData, browser: string) {
  if (!uuid(id) || !validToken(token)) throw new UserError("Liên kết quản lý bài chưa hợp lệ.");
  const item = parsePost(data);
  const hash = hashToken(token);
  await limitRequest("edit", browser, 8, 75);
  await database().transaction(async query => {
    await assertRoundOpen(query, item.roundId);
    const [current] = await query<{ status: string; updated_at: Date }>(`
      select status,updated_at from foxeco.posts
      where id=$1 and manage_token_hash=$2 and round_id=$3 for update`, [id, hash, item.roundId]);
    if (!current || current.status === "hidden") throw new UserError("Bài này hiện không thể sửa.");
    if (new Date(current.updated_at).toISOString() !== data.get("version")) {
      throw new UserError("Bài đã thay đổi. Vui lòng tải lại trạng thái trước khi sửa.");
    }
    await query(`
      update foxeco.posts set author_name=$2,category=$3,body=$4,status='pending',
        approved_at=null,moderation_note=null,updated_at=clock_timestamp() where id=$1`,
    [id,item.author,item.category,item.body]);
    await updateMedia(query, id, item.media, browser);
  });
}

export async function privatePost(id: string, token: string) {
  if (!uuid(id) || !validToken(token)) return null;
  return getManagedPost(id, hashToken(token));
}

export async function likePost(id: string, browser: string) {
  if (!uuid(id)) throw new UserError("Bài dự thi chưa hợp lệ.");
  await limitRequest("heart", browser, 40, 400);
  return database().transaction(async query => {
    const [post] = await query<{ author_browser_id: string }>(`
      select p.author_browser_id from foxeco.posts p join foxeco.rounds r on r.id=p.round_id
      join foxeco.campaigns c on c.id=r.campaign_id
      where p.id=$1 and p.status='approved' and ${published} for update of p`, [id]);
    if (!post) throw new UserError("Bài dự thi hiện không hiển thị.");
    if (post.author_browser_id === browser) throw new UserError("Bạn không thể thả tim cho bài của mình.");
    await query("insert into foxeco.reactions (post_id,browser_id) values ($1,$2) on conflict do nothing", [id,browser]);
    const [score] = await query<{ count: number }>("select count(*)::int count from foxeco.reactions where post_id=$1", [id]);
    return score.count;
  });
}
