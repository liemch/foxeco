import Image from "next/image";
import Link from "next/link";
import { CalendarDays, Camera, Coins, Leaf, Package, Route, Sparkles, Trophy, UsersRound } from "lucide-react";
import { getRounds, roundStatus } from "@/lib/content";
import { foxProLinks } from "@/lib/config";
import { RoundBadge, RoundDate, Gold } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const rounds = await getRounds();
  const featured = rounds.find(round => roundStatus(round) === "open") ?? rounds.find(round => roundStatus(round) === "upcoming");
  const { deep } = foxProLinks();
  return <div className="shell home">
    <section className="hero" aria-labelledby="hero-heading">
      <div className="hero-content">
        <div className="eyebrow"><Leaf size={16} /> SÂN CHƠI FOXECO TẠI ISC</div>
        <h1 id="hero-heading">Đi cùng nhau.<br /><em>Gửi điều hay.</em></h1>
        <p>Trải nghiệm Gửi Hàng, Đi Chung Xe trên FoxPro và kể lại câu chuyện của bạn trong minigame FoxEco.</p>
        <div className="actions">
          <Link href="/minigame" className="button primary"><CalendarDays size={18} /> Xem minigame</Link>
          {deep ? <a className="button hero-secondary" href={deep}>Mở FoxEco</a> : <Link href="/huong-dan" className="button hero-secondary">Hướng dẫn FoxPro</Link>}
        </div>
      </div>
      <div className="hero-art">
        <Image src="/foxeco-hero.webp" alt="Hai đồng nghiệp trao nhau một kiện hàng cạnh xe máy" fill priority sizes="(max-width: 800px) 96vw, 55vw" />
      </div>
    </section>

    {featured && <section className="featured" aria-label="Đợt minigame nổi bật">
      <span className="feature-icon"><Trophy size={25} /></span>
      <div className="featured-copy"><RoundBadge round={featured} /><h2>{featured.name}</h2><RoundDate round={featured} /></div>
      <div className="featured-action"><Gold amount={featured.gold_budget} />
        <Link className="button outline" href={`/minigame#${featured.id}`}>Xem thể lệ</Link>
      </div>
    </section>}

    <section className="home-section" aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">Trải nghiệm FoxEco</h2><p>Hai cách để kết nối với đồng nghiệp mỗi ngày.</p></div>
      <div className="feature-grid">
        <article className="feature-card feature-mint">
          <span className="feature-icon"><Package size={24} /></span>
          <div><h3>Gửi Hàng</h3><p>Đăng nhu cầu gửi hoặc nhận mang giúp một kiện hàng trên tuyến đường bạn đi.</p>
          <Link href="/huong-dan#gui-hang" className="text-link">Cách gửi hàng</Link></div>
        </article>
        <article className="feature-card feature-sun">
          <span className="feature-icon"><UsersRound size={24} /></span>
          <div><h3>Đi Chung Xe</h3><p>Đăng tuyến đường hoặc tìm chỗ đi cùng đồng nghiệp có hành trình phù hợp.</p>
          <Link href="/huong-dan#di-chung-xe" className="text-link">Cách đi chung xe</Link></div>
        </article>
      </div>
    </section>

    <section className="home-section participate" aria-labelledby="join-heading">
      <div className="section-heading"><h2 id="join-heading">Tham gia minigame</h2></div>
      <div className="tile-grid">
        <Link href="/huong-dan" className="join-tile"><Route size={24} /><h3>Trải nghiệm trên FoxPro</h3><p>Mở FoxEco và chọn tính năng phù hợp với bạn.</p></Link>
        <Link href="/khoanh-khac/moi" className="join-tile"><Camera size={24} /><h3>Gửi bài dự thi</h3><p>Điền tên hiển thị, kể lại trải nghiệm và đính kèm ảnh nếu muốn.</p></Link>
        <Link href="/top-tuan" className="join-tile"><Sparkles size={24} /><h3>Theo dõi Top tuần</h3><p>Đọc các bài đã duyệt và thả tim cho khoảnh khắc bạn yêu thích.</p></Link>
      </div>
      <Link className="text-link" href="/minigame#ket-qua"><Coins size={17} /> Xem kết quả minigame</Link>
    </section>
  </div>;
}
