"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UserError, cleanString, validWeek } from "@/lib/config";
import { adminSignIn, adminSignOut, requireAdmin } from "@/lib/auth";
import { deleteResult, deleteRound, saveAwardsArticle, saveCampaign, saveResult, saveRound } from "@/lib/admin";
import { syncWeeklyTop, withdrawWeeklyTop } from "@/lib/weekly-top";
import type { ActionState } from "@/lib/action-state";

function failure(error: unknown) {
  if (error instanceof UserError) return error.message;
  console.error("FoxEco action failed:", (error as { code?: string; name?: string })?.code ?? (error as Error)?.name);
  return "Có lỗi khi xử lý. Vui lòng thử lại.";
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
  awardsArticle: saveAwardsArticle, result: saveResult, deleteResult,
};

export async function adminAction(_: ActionState, data: FormData): Promise<ActionState> {
  try {
    const actor = await requireAdmin();
    const requested = data.get("intent");
    if (requested === "syncTop" || requested === "restoreTop" || requested === "withdrawTop") {
      let message: string;
      if (requested === "syncTop") {
        const { updated, skipped } = await syncWeeklyTop(actor);
        message = updated ? `Đã đồng bộ Top của ${updated} tuần.` : "Bản Top đã công bố được giữ nguyên.";
        if (skipped) message += ` Bỏ qua ${skipped} tuần đã gỡ.`;
      } else {
        const week = validWeek(String(data.get("week") ?? ""));
        if (!week) throw new UserError("Vui lòng chọn ngày thứ Hai hợp lệ.");
        if (requested === "withdrawTop") {
          await withdrawWeeklyTop(week, actor);
          message = "Đã gỡ Top của tuần đã chọn.";
        } else {
          await syncWeeklyTop(actor, week);
          message = "Đã đồng bộ và công bố lại Top của tuần đã chọn.";
        }
      }
      revalidatePath("/top-tuan");
      revalidatePath("/admin");
      return { ok: true, message };
    }
    if (typeof requested !== "string" || !Object.hasOwn(adminActions, requested)) throw new UserError("Thao tác chưa hợp lệ.");
    await adminActions[requested as keyof typeof adminActions](data, actor);
    for (const path of ["/", "/minigame", "/khoanh-khac", "/top-tuan", "/admin"]) revalidatePath(path);
    return { ok: true, message: "Đã cập nhật." };
  } catch (error) {
    return { error: failure(error) };
  }
}
