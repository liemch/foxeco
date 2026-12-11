import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { FeatureLinks } from "@/components/feature-links";
import { HomeBannerCarousel } from "@/components/home-banner-carousel";
import { MinigameStatus } from "@/components/minigame-status";
import { PendingNavigation } from "@/components/nav";
import { OrderRankingList, OrderRankingPeriod } from "@/components/order-ranking";
import { minigameEligibility } from "@/lib/campaign-copy";
import { getCampaign, getPublishedAwardsArticle, getRounds, minigamePhase } from "@/lib/content";
import { getPublishedOrderTop } from "@/lib/order-top";
import { roundTopKey } from "@/lib/top-periods";

export const dynamic = "force-dynamic";

const minigameLinks = [
  { href: "/minigame#the-le", title: "Thể lệ và cách tham gia", description: "Xem cách tham gia, lịch chơi và giải thưởng của từng đợt." },
  { href: "/top-tuan", title: "Top theo đợt", description: "Bảng xếp hạng theo đơn hợp lệ và kết quả góp ý." },
  { href: "/khoanh-khac", title: "Giải Khoảnh khắc", description: "Những câu chuyện được trao giải cùng kết quả Đợt 1." },
] as const;

export default async function Home() {
  const [rounds, campaign, orderTop] = await Promise.all([getRounds(), getCampaign(), getPublishedOrderTop()]);
  const phase = minigamePhase(rounds, campaign?.status === "closed");
  const article = await getPublishedAwardsArticle(campaign, rounds);
  const welcome = <section className="hero" aria-labelledby="hero-heading">
    <div className="hero-content">
      <span className="hero-context">FoxEco tại ISC</span>
      <h1 id="hero-heading">Tiện đường,<br /><em>giúp nhau nhé!</em></h1>
      <p>Nhờ mang giúp một kiện hàng, tìm người đi cùng tuyến hay kể lại một lần được đồng nghiệp giúp đỡ.</p>
      <div className="actions">
        <Link href="/minigame" className="button primary">Vào Minigame <ArrowRight size={18} aria-hidden="true" /><PendingNavigation /></Link>
        <a href="#features-heading" className="text-link">Xem các tình huống <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
    </div>
    <div className="hero-art">
      <Image src="/illustrations/foxeco-hero.webp" alt="Hai chú cáo FoxEco đi chung xe, chở theo một kiện hàng" fill preload
        sizes="(max-width: 760px) 92vw, (max-width: 1250px) 41vw, 490px" />
    </div>
  </section>;
  return <div className="shell home">
    <MinigameStatus phase={phase} />
    {article ? <HomeBannerCarousel announcement={
      <Link href="/khoanh-khac" className="hero hero-awards" aria-labelledby="hero-awards-heading">
        <div className="hero-content">
          <span className="hero-context">Minigame Đợt 1</span>
          <h2 id="hero-awards-heading">{article.title}</h2>
          <span className="button primary">Xem bài công bố <ArrowRight size={18} aria-hidden="true" /></span>
        </div>
        <div className="hero-art">
          <Image src="/illustrations/khoanh-khac.webp" alt="" fill loading="eager"
            sizes="(max-width: 760px) 92vw, (max-width: 1250px) 41vw, 490px" />
        </div>
        <PendingNavigation />
      </Link>}>{welcome}</HomeBannerCarousel> : welcome}

    <section className="home-section" aria-labelledby="features-heading">
      <div className="section-heading"><h2 id="features-heading">FoxEco giúp gì mỗi ngày?</h2></div>
      <FeatureLinks />
    </section>

    {orderTop && <section className="home-section" aria-labelledby="order-top-heading">
      <div className="section-heading">
        <h2 id="order-top-heading">Top Đợt 1</h2>
        <OrderRankingPeriod start={orderTop.starts_at} end={orderTop.ends_at} />
      </div>
      <OrderRankingList entries={orderTop.entries} />
      <Link href={`/top-tuan?week=${roundTopKey(orderTop)}`} className="text-link">Xem bảng Top Đợt 1 <PendingNavigation /></Link>
    </section>}

    <section className="home-section" aria-labelledby="join-heading">
      <div className="section-heading">
        <h2 id="join-heading">Tham gia minigame</h2>
        <p>{minigameEligibility}</p>
      </div>
      <ul className="home-links">
        {minigameLinks.map(({ href, title, description }) => <li key={href}><Link href={href}>
          <h3>{title}</h3><p>{description}</p><ArrowUpRight size={22} aria-hidden="true" /><PendingNavigation />
        </Link></li>)}
      </ul>
    </section>
  </div>;
}
