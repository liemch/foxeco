import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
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
    <div className="page-section">
      <Link href="/huong-dan" className="button outline"><ArrowLeft size={16} aria-hidden="true" /> Về Tìm hiểu FoxEco<PendingNavigation /></Link>
    </div>
  </div>;
}
