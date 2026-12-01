import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Package } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Giao hàng" };

export default function DeliveryGuide() {
  return <div className="shell page">
    <PageHeading icon={Package} tone="sun" title="Giao hàng" description="Gửi một kiện hàng nhờ đồng nghiệp có tuyến đường phù hợp." />
    <article className="surface guide">
      <div>
        <h2>Gửi và nhận hàng trong FoxEco</h2>
        <ol className="guide-steps">
          <li>Chọn vai trò <strong>Tôi cần gửi hàng</strong> hoặc <strong>Tôi nhận giao hàng</strong>.</li>
          <li>Đăng tin kiện hàng cần gửi hoặc xem Bảng tin để tìm kiện hàng có điểm giao nhận phù hợp với tuyến của mình.</li>
          <li>Hai bên thống nhất cách giao nhận và theo dõi trạng thái trong FoxEco.</li>
        </ol>
      </div>
      <Image src="/foxeco-parcel.webp" alt="" width={380} height={380} className="guide-illustration" />
    </article>
    <div className="page-section">
      <Link href="/huong-dan" className="button outline"><ArrowLeft size={16} aria-hidden="true" /> Về Tìm hiểu FoxEco<PendingNavigation /></Link>
    </div>
  </div>;
}
