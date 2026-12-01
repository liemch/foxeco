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
        <h2>Những việc nhỏ, tiện đường giúp nhau</h2>
        <p>Bạn sắp ghé một văn phòng khác và có thể mang giúp một tập hồ sơ. Một đồng nghiệp gần nhà lại đang tìm người đi làm cùng. FoxEco trên FoxPro giúp CBNV FPT Telecom tìm nhau trong những tình huống như vậy.</p>
      </div>
      <Image src="/foxeco-hero.webp" alt="Hai đồng nghiệp trao nhau một kiện hàng cạnh xe máy" width={650} height={433} className="guide-photo" />
    </div>
    <section className="page-section" aria-labelledby="feature-links-title">
      <div className="section-heading"><h2 id="feature-links-title">Giao hàng và Đi chung xe hoạt động thế nào?</h2></div>
      <FeatureLinks />
    </section>
  </div>;
}
