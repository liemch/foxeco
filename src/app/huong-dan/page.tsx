import type { Metadata } from "next";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import { FeatureLinks } from "@/components/feature-links";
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
    <section className="page-section" aria-labelledby="feature-links-title">
      <div className="section-heading"><h2 id="feature-links-title">Bạn muốn tìm hiểu mục nào?</h2></div>
      <FeatureLinks />
    </section>
  </div>;
}
