import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { isDemo, maxImageBytes, UserError, uuid } from "./config";
import { database } from "./db";
import { published, roundOpen } from "./content";
import { getAdmin } from "./auth";
import { limitRequest, signValue, verifyValue } from "./session";

const bucketName = "foxeco-posts";
type Access = "public" | "owner" | "admin";

function bucket() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase Storage is not configured.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).storage.from(bucketName);
}

export async function stageImage(file: File, roundId: string, browser: string) {
  if (!uuid(roundId)) throw new UserError("Vui lòng chọn đợt thi trước khi gửi ảnh.");
  if (file.size < 1 || file.size > maxImageBytes) throw new UserError("Mỗi ảnh tối đa 3 MB.");
  await limitRequest("photo", browser, 18, 150);
  const [round] = await database().query(`
    select r.id from foxeco.rounds r join foxeco.campaigns c on c.id=r.campaign_id
    where r.id=$1 and (${roundOpen}) and c.submissions_enabled`, [roundId]);
  if (!round) throw new UserError("Đợt thi hiện chưa nhận ảnh.");
  let output: Buffer;
  try {
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40_000_000, failOn: "warning" });
    const { format } = await image.metadata();
    if (!format || !["jpeg", "png", "webp"].includes(format)) throw new Error("format");
    output = await image.rotate().resize(1440, 1440, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 83 }).toBuffer();
  } catch {
    throw new UserError("Chọn ảnh JPEG, PNG hoặc WebP hợp lệ. Ảnh HEIC cần chuyển sang JPEG trước.");
  }
  if (output.length > maxImageBytes) throw new UserError("Ảnh sau xử lý vượt quá 3 MB.");
  const id = randomUUID();
  const path = id + ".webp";
  await database().query(`
    insert into foxeco.post_media (id,browser_id,object_path,mime_type,size_bytes)
    values ($1,$2,$3,'image/webp',$4)`, [id,browser,path,output.length]);
  if (isDemo()) {
    const dir = process.env.FOX_DEMO_MEDIA_PATH || ".local/media";
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, path), output, { flag: "wx" });
  } else {
    const { error } = await bucket().upload(path, output, { contentType: "image/webp", cacheControl: "0" });
    if (error) throw new Error("Image storage upload failed.");
  }
  await database().query("update foxeco.post_media set ready_at=clock_timestamp() where id=$1", [id]);
  return id;
}

export function mediaUrl(id: string, access: Access) {
  const until = Math.floor(Date.now() / 1000) + 15 * 60;
  const proof = signValue("media:" + access, id + "." + until);
  return `/anh/${id}?scope=${access}&proof=${proof}`;
}

export async function openMedia(id: string, scope: string | null, proof: string | null) {
  if (!uuid(id) || (scope !== "public" && scope !== "owner" && scope !== "admin")) return null;
  const value = verifyValue("media:" + scope, proof ?? undefined);
  if (!value) return null;
  const [key, until] = value.split(".");
  if (key !== id || !/^\d+$/.test(until) || Number(until) <= Date.now() / 1000) return null;
  if (scope === "admin" && !await getAdmin()) return null;
  const [media] = await database().query<{ object_path: string; mime_type: string }>(`
    select m.object_path,m.mime_type from foxeco.post_media m join foxeco.posts p on p.id=m.post_id
    join foxeco.rounds r on r.id=p.round_id join foxeco.campaigns c on c.id=r.campaign_id
    where m.id=$1 and m.ready_at is not null and m.revoked_at is null
    ${scope === "public" ? "and p.status='approved' and " + published : ""}`, [id]);
  if (!media) return null;
  if (isDemo()) {
    try {
      const bytes = await readFile(join(process.env.FOX_DEMO_MEDIA_PATH || ".local/media", media.object_path));
      return { body: new Uint8Array(bytes), mime: media.mime_type };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }
  const { data, error } = await bucket().download(media.object_path);
  return data && !error ? { body: data, mime: media.mime_type } : null;
}
