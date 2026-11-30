"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UserError, cleanString, validWeek } from "@/lib/config";
import { adminSignIn, adminSignOut, requireAdmin } from "@/lib/auth";
import { getBrowser, limitRequest } from "@/lib/session";
import { submitPost, updatePost, privatePost, likePost } from "@/lib/posts";
import { mediaUrl } from "@/lib/media";
import { getRounds } from "@/lib/content";
import { deleteResult, deleteRound, moderate, saveCampaign, saveResult, saveRound } from "@/lib/admin";
import { finalizeRank } from "@/lib/rank";
import type { ActionState } from "@/lib/action-state";

function failure(error: unknown) {
  if (error instanceof UserError) return error.message;
  console.error("FoxEco action failed:", (error as { code?: string; name?: string })?.code ?? (error as Error)?.name);
  return "Có lỗi khi xử lý. Vui lòng thử lại.";
}

export async function sendEntry(data: FormData) {
  try {
    return { item: await submitPost(data, await getBrowser()) };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function loadEntry(id: string, token: string) {
  try {
    const browser = await getBrowser();
    await limitRequest("track", browser, 35, 250);
    const post = await privatePost(id, token);
    if (!post) return { error: "Liên kết quản lý bài chưa hợp lệ." };
    const round = (await getRounds()).find(item => item.id === post.round_id);
    return {
      post: { ...post, created_at: new Date(post.created_at).toISOString(), updated_at: new Date(post.updated_at).toISOString() },
      photos: post.media_ids.map(mediaId => ({ id: mediaId, url: mediaUrl(mediaId, "owner") })),
      round: round?.name ?? "Đợt dự thi",
      canEdit: !!round?.accepting && post.status !== "hidden",
    };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function editEntry(id: string, token: string, data: FormData) {
  try {
    await updatePost(id, token, data, await getBrowser());
    revalidatePath("/khoanh-khac");
    revalidatePath("/top-tuan");
    return { ok: true };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function sendHeart(id: string) {
  try {
    const count = await likePost(id, await getBrowser());
    revalidatePath("/top-tuan");
    return { count };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function authAction(_: ActionState, data: FormData): Promise<ActionState> {
  try {
    await adminSignIn(cleanString(data, "email", 254, 3).toLowerCase(), String(data.get("password") ?? "").slice(0, 256));
  } catch (error) {
    return { error: failure(error) };
  }
  redirect("/admin");
}

export async function logout() {
  await adminSignOut();
  redirect("/admin");
}

const adminActions = {
  campaign: saveCampaign, round: saveRound, deleteRound,
  moderate, result: saveResult, deleteResult,
};

export async function adminAction(_: ActionState, data: FormData): Promise<ActionState> {
  try {
    const actor = await requireAdmin();
    const requested = data.get("intent");
    if (requested === "finalize") {
      const week = validWeek(String(data.get("week") ?? ""));
      if (!week) throw new UserError("Vui lòng chọn ngày thứ Hai hợp lệ.");
      const created = await finalizeRank(week, actor);
      revalidatePath("/top-tuan");
      revalidatePath("/admin");
      return { ok: true, message: created ? "Đã chốt Top tuần." : "Tuần này đã được chốt trước đó." };
    }
    if (typeof requested !== "string" || !Object.hasOwn(adminActions, requested)) throw new UserError("Thao tác chưa hợp lệ.");
    await adminActions[requested as keyof typeof adminActions](data, actor);
    for (const path of ["/", "/minigame", "/khoanh-khac", "/top-tuan", "/admin"]) revalidatePath(path);
    return { ok: true, message: "Đã cập nhật." };
  } catch (error) {
    return { error: failure(error) };
  }
}
