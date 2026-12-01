import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, Package, UsersRound } from "lucide-react";
import { FeatureLinks } from "@/components/feature-links";
import { PendingNavigation } from "@/components/nav";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Tìm hiểu FoxEco" };

export default function GuidePage() {
  return <div className="shell page">
    <PageHeading icon={BookOpen} title="Tìm hiểu FoxEco" description="Cách đồng nghiệp FPT Telecom giúp nhau giao hàng và đi chung xe." />
    <div className="surface guide">
      <div>
        <h2>Tiện đường, giúp nhau nhé!</h2>
        <p>FoxEco trên FoxPro giúp bạn tìm đồng nghiệp có tuyến đường phù hợp. Hôm nay bạn có thể mang giúp một kiện hàng trên đường đi họp. Ngày mai bạn có thể là người cần đi nhờ. Hai bên tìm nhau qua tin đăng và tự hẹn giờ, địa điểm phù hợp.</p>
      </div>
      <Image src="/foxeco-hero.webp" alt="Hai đồng nghiệp trao nhau một kiện hàng cạnh xe máy" width={650} height={433} className="guide-photo" />
    </div>
    <section className="page-section" aria-labelledby="feature-links-title">
      <div className="section-heading"><h2 id="feature-links-title">Giao hàng và Đi chung xe hoạt động thế nào?</h2></div>
      <FeatureLinks showVideoLinks />
    </section>
    <section className="page-section" aria-labelledby="foxeco-examples">
      <div className="section-heading"><h2 id="foxeco-examples">Một ngày cùng FoxEco</h2></div>
      <div className="feature-grid">
        <article className="surface guide-scenario">
          <span className="feature-icon" aria-hidden="true"><Package size={23} /></span>
          <h3>Tiện mang giúp một tập hồ sơ</h3>
          <p>Bạn chuẩn bị sang văn phòng khác họp. Một đồng nghiệp đang cần gửi hồ sơ đến đúng nơi đó và đã đăng kiện hàng, điểm giao nhận trên FoxEco.</p>
          <p>Bạn tìm thấy tin, nhận mang giúp và hẹn lấy hồ sơ ở sảnh. Hai bên theo dõi tình trạng kiện hàng trong FoxEco đến khi giao xong.</p>
        </article>
        <article className="surface guide-scenario">
          <span className="feature-icon" aria-hidden="true"><UsersRound size={23} /></span>
          <h3>Có bạn đi làm cùng</h3>
          <p>Bạn cần đi làm sớm và thấy một đồng nghiệp đăng chuyến cùng hướng. Bạn xem giờ đi, gửi yêu cầu rồi hẹn điểm đón khi được đồng ý.</p>
          <p>FoxEco chỉ chia sẻ số điện thoại và biển số cho hai bên sau khi yêu cầu được chấp nhận. Đến nơi, bạn có thể gửi một món quà cảm ơn trong FoxEco.</p>
        </article>
      </div>
    </section>
    <section className="page-section surface minigame-about" aria-labelledby="foxeco-story">
      <span className="feature-icon" aria-hidden="true"><BookOpen size={23} /></span>
      <div><h2 id="foxeco-story">Bạn có câu chuyện muốn kể?</h2><p>Chia sẻ một lần bạn được giúp hoặc tiện đường giúp đồng nghiệp trong Minigame.</p></div>
      <Link href="/minigame#the-le" className="button outline">Xem cách tham gia <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </section>
  </div>;
}
