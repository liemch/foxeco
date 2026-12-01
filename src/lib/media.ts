import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { isDemo, uuid } from "./config";
import { database } from "./db";
import { published } from "./content";
import { getAdmin } from "./auth";
import { verifyValue } from "./session";

const bucketName = "foxeco-posts";

function bucket() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase Storage is not configured.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).storage.from(bucketName);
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
