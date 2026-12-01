import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, Gamepad2 } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Gold, RoundDate } from "@/components/ui";
import { weeklyPrizeBudget } from "@/lib/campaign-awards";
import type { MinigamePhase } from "@/lib/content";

const waitingTitles = {
  unpublished: "Chờ BTC công bố lịch Minigame",
  between: "Đang chờ lịch đợt tiếp theo",
  ended: "Minigame đã kết thúc",
};

export function MinigameStatus({ phase, onMinigamePage = false }: { phase: MinigamePhase; onMinigamePage?: boolean }) {
  const title = phase.round
    ? `Đợt ${phase.round.pilot_week} ${phase.kind === "open" ? "đang diễn ra" : "sắp bắt đầu"}`
    : waitingTitles[phase.kind];
  const Icon = phase.kind === "open" ? Gamepad2 : phase.kind === "ended" ? CircleCheck : CalendarDays;
  const calendarUrl = `${onMinigamePage ? "" : "/minigame"}#${phase.round?.id ?? "lich-tuan"}`;
  const href = phase.kind === "ended" ? "/khoanh-khac" : calendarUrl;
  const label = phase.kind === "ended" ? "Xem Khoảnh khắc" : phase.round ? "Xem chi tiết đợt" : "Xem lịch Minigame";

  return <div className={`minigame-status minigame-status-${phase.kind}`} role="region" aria-label="Trạng thái minigame">
    <span className="feature-icon" aria-hidden="true"><Icon size={23} /></span>
    <div className="minigame-status-copy">
      <strong>{title}</strong>
      {phase.round && <RoundDate round={phase.round} />}
    </div>
    <div className="minigame-status-actions">
      {phase.round && !onMinigamePage && <Gold amount={weeklyPrizeBudget} />}
      <Link className="button outline" href={href}>{label} <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </div>
  </div>;
}
