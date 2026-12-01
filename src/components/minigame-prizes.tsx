import Link from "next/link";
import { ArrowRight, CalendarDays, Camera, Trophy } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Gold } from "@/components/ui";
import {
  activityPrize, feedbackPrize, momentPrizeBudget, momentPrizes,
  topPrize, totalPrizeBudget, totalPrizeCount, weeklyPrizeBudget,
} from "@/lib/campaign-awards";

const weeklyCategories = [
  { title: "Top đơn hợp lệ", ...topPrize },
  { title: "Góp ý hay", ...feedbackPrize },
  { title: "Hoạt động của tuần", ...activityPrize },
];

export function MinigamePrizes() {
  return <section className="page-section minigame-prizes" id="ket-qua" aria-labelledby="giai-thuong">
    <div className="prizes-heading">
      <h2 id="giai-thuong">Cơ cấu và lịch trao giải</h2>
      <div className="prizes-total"><span>{totalPrizeCount} suất giải</span><Gold amount={totalPrizeBudget} /></div>
    </div>

    <div className="prizes-grid">
      <article className="prize-card prize-card-moments">
        <header className="prize-card-header">
          <span className="feature-icon" aria-hidden="true"><Camera size={25} /></span>
          <div><h3>Giải Khoảnh khắc</h3><p>Công bố sau khi cả 3 tuần kết thúc</p></div>
          <Gold amount={momentPrizeBudget} />
        </header>
        <ul className="prize-breakdown">
          {momentPrizes.map(prize => <li key={prize.title}>
            <span>{prize.title}</span>
            <strong>{prize.count} suất × {prize.gold} Gold</strong>
          </li>)}
        </ul>
        <Link href="/khoanh-khac" className="prize-link">
          Xem giải Khoảnh khắc <ArrowRight size={17} aria-hidden="true" /><PendingNavigation />
        </Link>
      </article>

      <article className="prize-card prize-card-weekly">
        <header className="prize-card-header">
          <span className="feature-icon" aria-hidden="true"><Trophy size={24} /></span>
          <div><h3>Giải hằng tuần</h3><p>Trao sau mỗi tuần thi</p></div>
          <Gold amount={weeklyPrizeBudget} />
        </header>
        <ul className="prize-breakdown">
          {weeklyCategories.map(prize => <li key={prize.title}>
            <span>{prize.title}</span>
            <strong>{prize.count} suất × {prize.gold} Gold</strong>
          </li>)}
        </ul>
        <a href="#lich-tuan" className="prize-link">
          Xem lịch từng tuần <CalendarDays size={17} aria-hidden="true" />
        </a>
      </article>
    </div>
  </section>;
}
