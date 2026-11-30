import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink, Package, Smartphone, UsersRound } from "lucide-react";
import { foxProLinks } from "@/lib/config";
import { PageHeading } from "@/components/ui";

export const metadata: Metadata = { title: "Hướng dẫn FoxPro" };

export default function GuidePage() {
  const { deep, guide } = foxProLinks();
  return <div className="shell page">
    <PageHeading icon={Smartphone} title="Mở FoxEco trên FoxPro" description="Gửi Hàng và Đi Chung Xe được thực hiện trong FoxEco trên ứng dụng FoxPro." />
    <div className="surface guide">
      <div className="guide-steps">
        <ol><li>Mở ứng dụng FoxPro trên điện thoại.</li><li>Tìm và mở FoxEco trong ứng dụng.</li><li>Chọn Gửi Hàng hoặc Đi Chung Xe để bắt đầu.</li></ol>
        <div className="actions">
          {deep && <a href={deep} className="button primary">Mở FoxEco <ExternalLink size={16} /></a>}
          {guide && <a href={guide} className="button outline" target="_blank" rel="noreferrer">Xem hướng dẫn chính thức <ExternalLink size={16} /></a>}
        </div>
        {!guide && !deep && <p className="muted">BTC sẽ cập nhật liên kết chính thức khi có.</p>}
      </div>
      <Image src="/foxeco-hero.webp" alt="Hai đồng nghiệp trao nhau một kiện hàng cạnh xe máy" width={650} height={433} className="guide-photo" />
    </div>
    <div className="feature-grid page-grid">
      <section id="gui-hang" className="feature-card feature-mint"><span className="feature-icon"><Package /></span>
        <div><h2>Gửi Hàng</h2><p>Vào mục Gửi Hàng để đăng nhu cầu gửi hoặc xem tin có thể hỗ trợ. Theo dõi trạng thái giao nhận trong FoxEco.</p></div></section>
      <section id="di-chung-xe" className="feature-card feature-sun"><span className="feature-icon"><UsersRound /></span>
        <div><h2>Đi Chung Xe</h2><p>Vào mục Đi Chung Xe để đăng tuyến đi hoặc tìm chuyến phù hợp. Trao đổi và theo dõi chuyến trong FoxEco.</p></div></section>
    </div>
  </div>;
}
