import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FeatureLinks } from "@/components/feature-links";
import { PendingNavigation } from "@/components/nav";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Tìm hiểu FoxEco" };

export default function GuidePage() {
  return <div className="shell page">
    <PageHeading title="Tìm hiểu FoxEco" description="FoxEco trên FoxPro giúp đồng nghiệp FPT Telecom tìm người cùng tuyến để đi chung xe hoặc mang giúp một kiện hàng. Hai bên tìm nhau qua tin đăng và tự hẹn thời gian, địa điểm phù hợp." />
    <section className="page-section" aria-labelledby="feature-links-title">
      <div className="section-heading"><h2 id="feature-links-title">Giao hàng và Đi chung xe hoạt động thế nào?</h2></div>
      <FeatureLinks />
    </section>
    <section className="page-section" aria-labelledby="foxeco-examples">
      <div className="section-heading"><h2 id="foxeco-examples">Một ngày cùng FoxEco</h2></div>
      <div className="feature-grid">
        <article className="guide-scenario">
          <h3>Tiện mang giúp một tập hồ sơ</h3>
          <p>Bạn chuẩn bị sang văn phòng khác họp. Một đồng nghiệp đang cần gửi hồ sơ đến đúng nơi đó và đã đăng kiện hàng, điểm giao nhận trên FoxEco.</p>
          <p>Bạn tìm thấy tin, nhận mang giúp và hẹn lấy hồ sơ ở sảnh. Hai bên theo dõi tình trạng kiện hàng trong FoxEco đến khi giao xong.</p>
        </article>
        <article className="guide-scenario">
          <h3>Có bạn đi làm cùng</h3>
          <p>Bạn cần đi làm sớm và thấy một đồng nghiệp đăng chuyến cùng hướng. Bạn xem giờ đi, gửi yêu cầu rồi hẹn điểm đón khi được đồng ý.</p>
          <p>FoxEco chỉ chia sẻ số điện thoại và biển số cho hai bên sau khi yêu cầu được chấp nhận. Đến nơi, bạn có thể gửi một món quà cảm ơn trong FoxEco.</p>
        </article>
      </div>
    </section>
    <section className="page-section surface minigame-about" aria-labelledby="foxeco-story">
      <div><h2 id="foxeco-story">Bạn có câu chuyện muốn kể?</h2><p>Chia sẻ một lần bạn được giúp hoặc tiện đường giúp đồng nghiệp trên TechHub, bắt đầu từ Đợt 1.</p></div>
      <Link href="/minigame#the-le" className="button outline">Xem cách tham gia <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </section>
  </div>;
}
