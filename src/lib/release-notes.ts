import { cleanString, UserError, uuid, webUrl } from "./config";
import { database } from "./db";

export type ReleaseNote = {
  id: string;
  version: string;
  title: string;
  released_on: string;
  body: string;
  app_url: string | null;
  published_at: Date | null;
};

export function releaseNoteAnchor(id: string) {
  return `ban-${id}`;
}

export async function getReleaseNotes(includeDrafts = false) {
  return database().query<ReleaseNote>(`
    select id,version,title,to_char(released_on,'YYYY-MM-DD') as released_on,body,app_url,published_at
    from foxeco.release_notes r ${includeDrafts ? "" : "where published_at is not null"}
    order by r.released_on desc,created_at desc,id`);
}

export async function saveReleaseNote(data: FormData, actor: string) {
  const id = data.get("id");
  if (!uuid(id)) throw new UserError("Phiên bản cần lưu chưa hợp lệ.");
  const version = cleanString(data, "version", 40, 1);
  if (!/^[a-z0-9][a-z0-9._+-]*$/i.test(version)) {
    throw new UserError("Nhập số phiên bản như 1.2.0 hoặc 1.2.0-beta.1.");
  }
  const title = cleanString(data, "title", 120, 1);
  const releasedOn = cleanString(data, "released_on", 10, 10);
  const date = new Date(`${releasedOn}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(releasedOn) || releasedOn.startsWith("0000") ||
    !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== releasedOn) {
    throw new UserError("Ngày phát hành chưa hợp lệ.");
  }
  const body = cleanString(data, "body", 10000);
  const rawUrl = cleanString(data, "app_url", 2048);
  const appUrl = rawUrl ? webUrl(rawUrl) : null;
  if (rawUrl && (!appUrl || appUrl.href.length > 2048)) throw new UserError("Link cập nhật cần dùng HTTPS và tối đa 2048 ký tự.");
  const status = data.get("status");
  if (status !== "published" && status !== "draft") throw new UserError("Chọn trạng thái bản phát hành.");
  if (status === "published" && !body) throw new UserError("Thêm nội dung thay đổi trước khi công bố.");

  try {
    await database().transaction(async query => {
      const [changed] = await query(`
        insert into foxeco.release_notes as r (id,version,title,released_on,body,app_url,published_at)
        values ($1,$2,$3,$4,$5,$6,case when $7::boolean then statement_timestamp() end)
        on conflict (id) do update set version=excluded.version,title=excluded.title,released_on=excluded.released_on,
          body=excluded.body,app_url=excluded.app_url,
          published_at=case when $7::boolean then coalesce(r.published_at,excluded.published_at) end
        where (r.version,r.title,r.released_on,r.body,r.app_url,r.published_at is not null)
          is distinct from (excluded.version,excluded.title,excluded.released_on,excluded.body,excluded.app_url,$7::boolean)
        returning id`, [id, version, title, releasedOn, body, appUrl?.href ?? null, status === "published"]);
      if (changed) {
        await query("insert into foxeco.moderation_audit (actor_id,target_id,action) values ($1,$2,$3)",
          [actor, id, status === "published" ? "release_note_published" : "release_note_draft_saved"]);
      }
    });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") throw new UserError("Số phiên bản này đã có. Mở bản đã lưu để chỉnh sửa.");
    throw error;
  }
  return id;
}
