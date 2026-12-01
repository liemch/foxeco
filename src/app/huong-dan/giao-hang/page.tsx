import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { GuideVideo } from "@/components/guide-video";
import { PendingNavigation } from "@/components/nav";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Giao hàng" };

export default function DeliveryGuide() {
  return <div className="shell page">
    <PageHeading icon={Package} tone="sun" title="Giao hàng" description="Có tập hồ sơ cần gửi sang văn phòng khác? Biết đâu một đồng nghiệp sắp ghé đúng nơi." />
    <article className="surface guide">
      <div>
        <h2>Gửi và nhận hàng trong FoxEco</h2>
        <ol className="guide-steps">
          <li>Có đồ cần gửi thì chọn <strong>Tôi cần gửi hàng</strong>. Nếu tiện đường mang giúp, chọn <strong>Tôi nhận giao hàng</strong>.</li>
          <li>Khi đăng tin, ghi rõ kiện hàng và điểm giao nhận. Nếu muốn nhận giao, xem Bảng tin để tìm kiện hàng có điểm đến hợp tuyến.</li>
          <li>Hai bên hẹn cách bàn giao rồi theo dõi tình trạng kiện hàng trong FoxEco.</li>
        </ol>
      </div>
      <Image src="/foxeco-parcel.webp" alt="" width={380} height={380} className="guide-illustration" />
    </article>
    <section id="video-demo" className="page-section guide-videos" aria-labelledby="video-demo-title">
      <div className="section-heading"><h2 id="video-demo-title">Video hướng dẫn giao hàng</h2></div>
      <GuideVideo file="giao-hang-thanh-cong" title="Từ đăng tin đến gửi lời cảm ơn" duration="1:09"
        description="Linh đăng tin nhờ mang giúp laptop. Tuấn nhận giao, chụp ảnh xác nhận và Linh gửi quà cảm ơn." />
      <GuideVideo file="giao-hang-hoan-hang" title="Xử lý khi không giao được hàng" duration="0:57"
        description="Khi không liên hệ được người nhận, Tuấn báo tình trạng, hẹn trả hàng và Linh xác nhận đã nhận lại laptop." />
    </section>
    <div className="page-section">
      <Link href="/huong-dan" className="button outline"><ArrowLeft size={16} aria-hidden="true" /> Về Tìm hiểu FoxEco<PendingNavigation /></Link>
    </div>
  </div>;
}
