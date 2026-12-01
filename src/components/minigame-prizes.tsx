import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Gold } from "@/components/ui";
import {
  activityPrize, feedbackPrize, momentPrizeBudget, momentPrizes,
  topPrize, totalPrizeBudget, totalPrizeCount, weeklyPrizeBudget,
} from "@/lib/campaign-awards";

const weeklyCategories = [
  { title: "Top đơn hợp lệ", ...topPrize },
  { title: "Góp ý hay", ...feedbackPrize },
  { title: "Hoạt động của đợt", ...activityPrize },
];

export function MinigamePrizes() {
  return <section className="page-section minigame-prizes" id="ket-qua" aria-labelledby="giai-thuong">
    <div className="section-heading prizes-heading">
      <h2 id="giai-thuong">Cơ cấu và lịch trao giải</h2>
      <div className="prizes-total"><span>{totalPrizeCount} suất giải</span><Gold amount={totalPrizeBudget} /></div>
    </div>

    <div className="prizes-grid">
      <article className="prize-card prize-card-moments">
        <header className="prize-card-header">
          <div className="moment-prize-heading">
            <Image src="/illustrations/minigame/khoanh-khac.webp" alt="" width={52} height={52}
              className="minigame-sticker" unoptimized />
            <div><h3>Giải Khoảnh khắc</h3><p>Nhận bài từ Đợt 1. Công bố sau cả 3 đợt.</p></div>
          </div>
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
          <div><h3>Giải theo đợt</h3><p>Trao sau mỗi đợt thi</p></div>
          <Gold amount={weeklyPrizeBudget} />
        </header>
        <ul className="prize-breakdown">
          {weeklyCategories.map(prize => <li key={prize.title}>
            <span>{prize.title}</span>
            <strong>{prize.count} suất × {prize.gold} Gold</strong>
          </li>)}
        </ul>
        <a href="#lich-tuan" className="prize-link">
          Xem lịch từng đợt <ArrowRight size={17} aria-hidden="true" />
        </a>
      </article>
    </div>
  </section>;
}
