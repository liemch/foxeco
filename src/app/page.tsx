import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Camera, PawPrint, Sparkles, Trophy } from "lucide-react";
import { FeatureLinks } from "@/components/feature-links";
import { PendingNavigation } from "@/components/nav";
import { weeklyPrizeBudget } from "@/lib/campaign-awards";
import { getRounds, roundStatus } from "@/lib/content";
import { RoundBadge, RoundDate, Gold } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const rounds = await getRounds();
  const featured = rounds.find(round => roundStatus(round) === "open") ?? rounds.find(round => roundStatus(round) === "upcoming");
  return <div className="shell home">
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero-content">
        <div className="eyebrow"><PawPrint size={17} aria-hidden="true" /> Cộng đồng FoxEco tại ISC</div>
        <h1 id="hero-heading">Tiện đường,<br /><em>giúp nhau nhé!</em></h1>
        <p>Một tập hồ sơ được mang giúp, một chuyến đi làm có thêm bạn. Kể lại chuyện của bạn và góp ý thật lòng trong 3 tuần minigame FoxEco.</p>
        <div className="actions">
          <Link href="/minigame" className="button primary"><CalendarDays size={18} aria-hidden="true" /> Xem lịch minigame<PendingNavigation /></Link>
          <Link href="/huong-dan" className="button outline"><BookOpen size={18} aria-hidden="true" /> Tìm hiểu FoxEco<PendingNavigation /></Link>
        </div>
      </div>
      <div className="hero-art">
        <Image src="/foxeco-mascot-ride.webp" alt="Cáo FoxEco chạy xe xanh, chở theo một kiện hàng" fill priority sizes="(max-width: 760px) 94vw, (max-width: 1220px) 56vw, 690px" />
        <Sparkles className="hero-sparkle" size={44} aria-hidden="true" />
      </div>
    </section>

    <section className="home-section" aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">Tiện đường, bạn có thể giúp gì?</h2></div>
      <FeatureLinks />
    </section>

    <section className="home-section" aria-labelledby="join-heading">
      <div className="section-heading"><h2 id="join-heading">Tham gia minigame</h2></div>
      <div className="tile-grid">
        <Link href="/minigame#the-le" className="join-tile"><span className="feature-icon"><CalendarDays size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Thể lệ và lịch chơi</h3><p>Tìm cách đăng bài, chơi Kahoot và góp ý qua khảo sát nhận Gold.</p><PendingNavigation /></Link>
        <Link href="/top-tuan" className="join-tile"><span className="feature-icon"><Sparkles size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Top tuần và giải khảo sát</h3><p>Xem ai có nhiều đơn hợp lệ nhất và ai nhận giải Góp ý hay.</p><PendingNavigation /></Link>
        <Link href="/khoanh-khac" className="join-tile"><span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Giải Khoảnh khắc</h3><p>Những câu chuyện được trao giải sẽ được công bố khi cả 3 tuần khép lại.</p><PendingNavigation /></Link>
      </div>
      {featured && <div className="featured" role="group" aria-label="Đợt minigame nổi bật">
        <span className="feature-icon"><Trophy size={27} aria-hidden="true" /></span>
        <div className="featured-copy"><RoundBadge round={featured} /><h3>Tuần {featured.pilot_week}</h3><RoundDate round={featured} /></div>
        <div className="featured-action"><div className="featured-prize"><span>Quỹ thưởng tuần</span><Gold amount={weeklyPrizeBudget} /></div>
          <Link className="button outline" href={`/minigame#${featured.id}`}>Xem lịch tuần <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
        </div>
      </div>}
    </section>
  </div>;
}
