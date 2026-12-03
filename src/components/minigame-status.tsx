import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Gold, RoundDate } from "@/components/ui";
import { resolveRoundPrizePlan, roundGameTitle, roundPrizeTotal } from "@/lib/campaign-awards";
import type { MinigamePhase } from "@/lib/content";

const waitingTitles = {
  unpublished: "Chờ BTC công bố lịch Minigame",
  between: "Đang chờ lịch đợt tiếp theo",
  ended: "Minigame đã kết thúc",
};

export function MinigameStatus({ phase, onMinigamePage = false }: { phase: MinigamePhase; onMinigamePage?: boolean }) {
  const week = phase.round?.pilot_week ?? 0;
  const game = phase.round ? roundGameTitle(week, phase.round.name) : "";
  const title = phase.round
    ? `Đợt ${week} ${phase.kind === "open" ? "đang diễn ra" : "sắp bắt đầu"}`
    : waitingTitles[phase.kind];
  const prizeTotal = phase.round ? roundPrizeTotal(week, resolveRoundPrizePlan(week, phase.round.prize_plan)) : 0;
  const calendarUrl = `${onMinigamePage ? "" : "/minigame"}#${phase.round?.id ?? "lich-tuan"}`;
  const href = phase.kind === "ended" ? "/khoanh-khac" : calendarUrl;
  const label = phase.kind === "ended" ? "Xem Khoảnh khắc" : phase.round ? "Xem chi tiết đợt" : "Xem lịch Minigame";

  return <div className={`minigame-status minigame-status-${phase.kind}`} role="region" aria-label="Trạng thái minigame">
    <div className="minigame-status-copy">
      <strong>{title}{game && ` · ${game}`}</strong>
      {phase.round && <RoundDate round={phase.round} />}
    </div>
    <div className="minigame-status-actions">
      {!onMinigamePage && prizeTotal > 0 && <Gold amount={prizeTotal} />}
      <Link className="text-link" href={href}>{label} <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </div>
  </div>;
}
