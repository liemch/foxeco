import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LockKeyhole, UsersRound } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Đi chung xe" };

export default function RideGuide() {
  return <div className="shell page">
    <PageHeading icon={UsersRound} tone="violet" title="Đi chung xe" description="Sáng đến văn phòng hay chiều về nhà, tìm một đồng nghiệp đi cùng tuyến và hợp giờ." />
    <article className="surface guide">
      <div>
        <h2>Đi chung xe trong FoxEco</h2>
        <ol className="guide-steps">
          <li>Chọn <strong>Tôi cần đi nhờ</strong> nếu muốn tìm người chở, hoặc <strong>Tôi nhận chở đồng nghiệp</strong> nếu xe còn chỗ.</li>
          <li>Đăng tuyến và giờ đi, hoặc xem Bảng tin và gửi yêu cầu khi tìm thấy chuyến hợp với mình.</li>
          <li>Khi yêu cầu được chấp nhận, hai bên hẹn điểm đón. Người chở xác nhận lúc bắt đầu. Khi đến nơi, người chở hoặc người đi nhờ xác nhận kết thúc chuyến.</li>
          <li>Sau chuyến đi, người đi nhờ có thể gửi một món quà cảm ơn trong FoxEco.</li>
        </ol>
        <div className="notice"><LockKeyhole size={17} aria-hidden="true" /> Thông tin liên hệ và biển số chỉ được chia sẻ giữa hai bên sau khi yêu cầu được chấp nhận.</div>
      </div>
      <Image src="/foxeco-scooter.webp" alt="" width={380} height={380} className="guide-illustration" />
    </article>
    <div className="page-section">
      <Link href="/huong-dan" className="button outline"><ArrowLeft size={16} aria-hidden="true" /> Về Tìm hiểu FoxEco<PendingNavigation /></Link>
    </div>
  </div>;
}
