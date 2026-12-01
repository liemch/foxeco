import type { Metadata } from "next";
import Image from "next/image";
import { BookOpen, LockKeyhole, Package, UsersRound } from "lucide-react";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Tìm hiểu FoxEco" };

export default function GuidePage() {
  return <div className="shell page">
    <PageHeading icon={BookOpen} title="Tìm hiểu FoxEco" />
    <div className="surface guide">
      <div>
        <h2>Có đồng nghiệp cùng tuyến</h2>
        <p>FoxEco là tính năng tương trợ nội bộ của FPT Telecom trên FoxPro. Đồng nghiệp cùng tuyến có thể mang giúp một kiện hàng hoặc đi làm, về nhà cùng nhau.</p>
      </div>
      <Image src="/foxeco-hero.webp" alt="Hai đồng nghiệp trao nhau một kiện hàng cạnh xe máy" width={650} height={433} className="guide-photo" />
    </div>
    <div className="feature-grid page-grid">
      <section id="gui-hang" className="feature-card feature-mint"><span className="feature-icon"><Package /></span>
        <div><h2>Giao hàng</h2><p>Người đăng chọn <strong>Tôi cần gửi hàng</strong> hoặc <strong>Tôi nhận giao hàng</strong>. Hai bên có thể tìm tin phù hợp và theo dõi giao nhận trong FoxEco.</p></div></section>
      <section id="di-chung-xe" className="feature-card feature-sun"><span className="feature-icon"><UsersRound /></span>
        <div>
          <h2>Đi chung xe</h2>
          <ol className="ride-steps">
            <li>Chọn <strong>Tôi cần đi nhờ</strong> hoặc <strong>Tôi nhận chở đồng nghiệp</strong>.</li>
            <li>Đăng tuyến và giờ đi, hoặc mở Bảng tin để gửi yêu cầu trên tin phù hợp.</li>
            <li>Khi yêu cầu được chấp nhận, hai bên liên hệ để hẹn điểm đón và xác nhận chuyến trong FoxEco.</li>
          </ol>
          <div className="notice"><LockKeyhole size={17} aria-hidden="true" /> Thông tin liên hệ và biển số chỉ được chia sẻ giữa hai bên sau khi yêu cầu được chấp nhận.</div>
        </div>
      </section>
    </div>
  </div>;
}
