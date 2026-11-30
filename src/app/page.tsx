import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Camera, Coins, PawPrint, PenLine, Route, Sparkles, Trophy } from "lucide-react";
import { getRounds, roundStatus } from "@/lib/content";
import { foxProLinks } from "@/lib/config";
import { RoundBadge, RoundDate, Gold } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const rounds = await getRounds();
  const featured = rounds.find(round => roundStatus(round) === "open") ?? rounds.find(round => roundStatus(round) === "upcoming");
  const entryHref = featured?.accepting ? `/khoanh-khac/moi?round=${featured.id}` : null;
  const { deep } = foxProLinks();
  return <div className="shell home">
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero-content">
        <div className="eyebrow"><PawPrint size={17} aria-hidden="true" /> Minigame FoxEco tại ISC</div>
        <h1 id="hero-heading">Đi cùng nhau.<br /><em>Gửi điều hay.</em></h1>
        <p>Gửi một kiện hàng, đi chung một chuyến. Kể lại chuyện hay của bạn để tham gia minigame FoxEco!</p>
        <div className="actions">
          {entryHref && <Link href={entryHref} className="button primary"><PenLine size={18} aria-hidden="true" /> Gửi bài dự thi</Link>}
          <Link href="/minigame" className={`button ${entryHref ? "hero-secondary" : "primary"}`}><CalendarDays size={18} aria-hidden="true" /> Xem minigame</Link>
        </div>
        <div className="hero-guide">
          {entryHref && <span>Gửi bài không cần đăng nhập</span>}
          {deep ? <a className="text-link" href={deep}>Mở FoxEco <ArrowUpRight size={15} aria-hidden="true" /></a>
            : <Link href="/huong-dan" className="text-link">Hướng dẫn FoxPro <ArrowRight size={15} aria-hidden="true" /></Link>}
        </div>
      </div>
      <div className="hero-art">
        <Image src="/foxeco-mascot-ride.webp" alt="Cáo FoxEco chạy xe xanh, chở theo một kiện hàng" fill priority sizes="(max-width: 760px) 94vw, (max-width: 1220px) 56vw, 690px" />
        <Sparkles className="hero-sparkle" size={44} aria-hidden="true" />
      </div>
    </section>

    {featured && <section className="featured" aria-label="Đợt minigame nổi bật">
      <span className="feature-icon"><Trophy size={27} aria-hidden="true" /></span>
      <div className="featured-copy"><RoundBadge round={featured} /><h2>{featured.name}</h2><RoundDate round={featured} /></div>
      <div className="featured-action"><div className="featured-prize"><span>Quỹ thưởng đợt</span><Gold amount={featured.gold_budget} /></div>
        <Link className="button outline" href={`/minigame#${featured.id}`}>Xem thể lệ <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </section>}

    <section className="home-section" aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">Trải nghiệm FoxEco</h2></div>
      <div className="feature-grid illustrated-grid">
        <Link href="/huong-dan#gui-hang" className="feature-card illustrated-card feature-sun">
          <div className="illustrated-copy"><h3>Gửi Hàng</h3><p>Nhờ đồng nghiệp mang giúp một kiện hàng trên tuyến đường họ đi.</p>
            <span className="illustrated-link">Cách gửi hàng <ArrowRight size={15} aria-hidden="true" /></span></div>
          <Image src="/foxeco-parcel.webp" alt="" width={380} height={380} className="feature-art" />
        </Link>
        <Link href="/huong-dan#di-chung-xe" className="feature-card illustrated-card feature-violet">
          <div className="illustrated-copy"><h3>Đi Chung Xe</h3><p>Tìm đồng nghiệp cùng tuyến hoặc đăng chuyến để rủ người đi chung.</p>
            <span className="illustrated-link">Cách đi chung xe <ArrowRight size={15} aria-hidden="true" /></span></div>
          <Image src="/foxeco-scooter.webp" alt="" width={380} height={380} className="feature-art" />
        </Link>
      </div>
    </section>

    <section className="home-section participate" aria-labelledby="join-heading">
      <div className="section-heading"><h2 id="join-heading">Tham gia minigame</h2></div>
      <div className="tile-grid">
        <Link href="/huong-dan" className="join-tile"><span className="feature-icon"><Route size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Trải nghiệm trên FoxPro</h3><p>Mở FoxEco và chọn Gửi Hàng hoặc Đi Chung Xe.</p></Link>
        <Link href={entryHref ?? "/khoanh-khac/moi"} className="join-tile"><span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Gửi bài dự thi</h3><p>Điền tên hiển thị, kể chuyện và thêm ảnh nếu muốn.</p></Link>
        <Link href="/top-tuan" className="join-tile"><span className="feature-icon"><Sparkles size={22} aria-hidden="true" /></span><ArrowUpRight className="join-arrow" size={20} aria-hidden="true" /><h3>Theo dõi Top tuần</h3><p>Xem thứ hạng và khoảnh khắc nổi bật của đồng nghiệp.</p></Link>
      </div>
      <Link className="text-link" href="/minigame#ket-qua"><Coins size={17} /> Xem kết quả minigame</Link>
    </section>
  </div>;
}
