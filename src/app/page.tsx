import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Camera, PawPrint, Sparkles, Trophy } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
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
        <h1 id="hero-heading">Đi cùng nhau.<br /><em>Gửi điều hay.</em></h1>
        <p>Chia sẻ câu chuyện đi chung xe hoặc giao hàng cùng đồng nghiệp để tham gia minigame FoxEco.</p>
        <div className="actions">
          <Link href="/minigame" className="button primary"><CalendarDays size={18} aria-hidden="true" /> Xem minigame<PendingNavigation /></Link>
          <Link href="/huong-dan" className="button outline"><BookOpen size={18} aria-hidden="true" /> Tìm hiểu FoxEco<PendingNavigation /></Link>
        </div>
      </div>
      <div className="hero-art">
        <Image src="/foxeco-mascot-ride.webp" alt="Cáo FoxEco chạy xe xanh, chở theo một kiện hàng" fill priority sizes="(max-width: 760px) 94vw, (max-width: 1220px) 56vw, 690px" />
        <Sparkles className="hero-sparkle" size={44} aria-hidden="true" />
      </div>
    </section>

    <section className="home-section" aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">Đồng nghiệp giúp nhau cùng tuyến</h2></div>
      <div className="feature-grid illustrated-grid">
        <Link href="/huong-dan#gui-hang" className="feature-card illustrated-card feature-sun">
          <div className="illustrated-copy"><h3>Giao hàng</h3><p>Nhờ gửi hàng hoặc nhận mang giúp đồng nghiệp cùng tuyến.</p>
            <span className="illustrated-link">Cách giao hàng <ArrowRight size={15} aria-hidden="true" /></span></div>
          <Image src="/foxeco-parcel.webp" alt="" width={380} height={380} className="feature-art" />
          <PendingNavigation />
        </Link>
        <Link href="/huong-dan#di-chung-xe" className="feature-card illustrated-card feature-violet">
          <div className="illustrated-copy"><h3>Đi chung xe</h3><p>Đăng tin cần đi nhờ hoặc nhận chở đồng nghiệp trên đường đi làm, về nhà.</p>
            <span className="illustrated-link">Cách đi chung xe <ArrowRight size={15} aria-hidden="true" /></span></div>
          <Image src="/foxeco-scooter.webp" alt="" width={380} height={380} className="feature-art" />
          <PendingNavigation />
        </Link>
      </div>
    </section>

    <section className="home-section" aria-labelledby="join-heading">
      <div className="section-heading"><h2 id="join-heading">Tham gia minigame</h2></div>
      <div className="tile-grid">
        <Link href="/minigame#lich" className="join-tile"><span className="feature-icon"><CalendarDays size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Xem thể lệ tham gia</h3><p>Đọc thể lệ từng đợt và mở nhóm trung tâm.</p><PendingNavigation /></Link>
        <Link href="/top-tuan" className="join-tile"><span className="feature-icon"><Sparkles size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Theo dõi Top tuần</h3><p>Xem thứ hạng và bài nổi bật do BTC công bố.</p><PendingNavigation /></Link>
        <Link href="/khoanh-khac" className="join-tile"><span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Xem kết quả Khoảnh khắc</h3><p>Xem bài công bố giải Gold của BTC.</p><PendingNavigation /></Link>
      </div>
      {featured && <div className="featured" role="group" aria-label="Đợt minigame nổi bật">
        <span className="feature-icon"><Trophy size={27} aria-hidden="true" /></span>
        <div className="featured-copy"><RoundBadge round={featured} /><h3>{featured.name}</h3><RoundDate round={featured} /></div>
        <div className="featured-action"><div className="featured-prize"><span>Quỹ thưởng đợt</span><Gold amount={featured.gold_budget} /></div>
          <Link className="button outline" href={`/minigame#${featured.id}`}>Xem thể lệ <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
        </div>
      </div>}
    </section>
  </div>;
}
