"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { UserError, cleanString, validWeek } from "@/lib/config";
import { adminSignIn, adminSignOut, requireAdmin } from "@/lib/auth";
import { deleteResult, deleteRound, saveAwardsArticle, saveCampaign, saveResult, saveRound } from "@/lib/admin";
import { syncWeeklyTop, withdrawWeeklyTop } from "@/lib/weekly-top";
import { importOrderTop, publishOrderTop, withdrawOrderTop } from "@/lib/order-top";
import { getBrowser, limitRequest } from "@/lib/session";
import { recordSurveyResponse } from "@/lib/survey";
import { saveSurveyTemplate } from "@/lib/survey-templates";
import { saveReleaseNote } from "@/lib/release-notes";
import { pickLuckyWinner, saveLuckyDraw, type LuckyDraw } from "@/lib/lucky-draw";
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

export async function surveyAction(roundId: string, submissionId: string, versionId: string, _: ActionState, data: FormData): Promise<ActionState> {
  try {
    await limitRequest("survey-submit", await getBrowser(), 10, 300);
    await recordSurveyResponse(roundId, submissionId, versionId, data);
    return { ok: true, message: "BTC đã nhận được phản hồi. Cảm ơn bạn đã góp ý cho FoxEco!" };
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function surveyTemplateAction(_: ActionState, data: FormData): Promise<ActionState> {
  let id: string;
  try {
    id = await saveSurveyTemplate(data, await requireAdmin());
    revalidatePath("/admin");
  } catch (error) {
    return { error: failure(error) };
  }
  redirect(`/admin?tab=khao-sat&bo=${id}&da-luu=1`);
}

export async function releaseNoteAction(_: ActionState, data: FormData): Promise<ActionState> {
  let id: string;
  try {
    id = await saveReleaseNote(data, await requireAdmin());
    revalidatePath("/admin");
    revalidatePath("/release-notes");
  } catch (error) {
    return { error: failure(error) };
  }
  redirect(`/admin?tab=release-notes&ban=${id}&da-luu=1`);
}

export async function luckyDrawAction(
  intent: "setup" | "race", revision: unknown, names?: string,
): Promise<{ draw: LuckyDraw } | { error: string }> {
  try {
    const actor = await requireAdmin();
    if (intent === "setup") return { draw: await saveLuckyDraw(actor, names, revision) };
    if (intent === "race") return { draw: await pickLuckyWinner(actor, revision) };
    throw new UserError("Thao tác chưa hợp lệ.");
  } catch (error) {
    return { error: failure(error) };
  }
}

export async function orderTopAction(_: ActionState, data: FormData): Promise<ActionState> {
  try {
    const actor = await requireAdmin();
    let message: string;
    switch (data.get("intent")) {
      case "import":
      case "import-separate":
        await importOrderTop(data.get("intent") === "import"
          ? { combined: data.get("csv") }
          : { delivery: data.get("delivery_csv"), carpool: data.get("carpool_csv") }, actor);
        revalidatePath("/admin");
        return { ok: true, message: "Đã tính xong bản nháp. BTC có thể kiểm tra danh sách bên dưới." };
      case "publish":
        await publishOrderTop(data.get("revision"), actor);
        message = "Đã công bố Top Đợt 1.";
        break;
      case "withdraw":
        await withdrawOrderTop(data.get("publication"), actor);
        message = "Đã gỡ bản Top Đợt 1 từ CSV.";
        break;
      default:
        throw new UserError("Thao tác chưa hợp lệ.");
    }
    for (const path of ["/", "/top-tuan", "/admin"]) revalidatePath(path);
    return { ok: true, message };
  } catch (error) {
    return { error: failure(error) };
  }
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
        message = updated ? `Đã đồng bộ Top của ${updated} đợt.` : "Bản Top đã công bố được giữ nguyên.";
        if (skipped) message += ` Bỏ qua ${skipped} đợt đã gỡ.`;
      } else {
        const week = validWeek(String(data.get("week") ?? ""));
        if (!week) throw new UserError("Vui lòng chọn đợt hợp lệ.");
        if (requested === "withdrawTop") {
          await withdrawWeeklyTop(week, actor);
          message = "Đã gỡ Top của đợt đã chọn.";
        } else {
          await syncWeeklyTop(actor, week);
          message = "Đã đồng bộ và công bố lại Top của đợt đã chọn.";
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
