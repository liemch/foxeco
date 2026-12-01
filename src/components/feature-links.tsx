import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PlayCircle } from "lucide-react";
import { PendingNavigation } from "@/components/nav";

const features = [
  {
    id: "gui-hang",
    href: "/huong-dan/giao-hang",
    title: "Giao hàng",
    description: "Cần gửi hồ sơ sang văn phòng khác? Thử tìm đồng nghiệp sắp ghé qua.",
    label: "Cách giao hàng",
    tone: "sun",
    image: "/foxeco-parcel.webp",
  },
  {
    id: "di-chung-xe",
    href: "/huong-dan/di-chung-xe",
    title: "Đi chung xe",
    description: "Còn chỗ trên xe hay cần đi nhờ? Tìm đồng nghiệp có cùng tuyến.",
    label: "Cách đi chung xe",
    tone: "violet",
    image: "/foxeco-scooter.webp",
  },
] as const;

export function FeatureLinks({ showVideoLinks = false }: { showVideoLinks?: boolean }) {
  return <div className="feature-grid illustrated-grid">
    {features.map(({ id, href, title, description, label, tone, image }) => (
      <div className="feature-link-group" key={id} id={id}>
        <Link href={href} className={`feature-card illustrated-card feature-${tone}`}>
          <div className="illustrated-copy">
            <h3>{title}</h3>
            <p>{description}</p>
            <span className="illustrated-link">{label} <ArrowRight size={15} aria-hidden="true" /></span>
          </div>
          <Image src={image} alt="" width={380} height={380} className="feature-art" />
          <PendingNavigation />
        </Link>
        {showVideoLinks && <Link href={`${href}#video-demo`} className="text-link feature-video-link" aria-label={`Xem video demo ${title}`}>
          <PlayCircle size={18} aria-hidden="true" /> Xem video demo<PendingNavigation />
        </Link>}
      </div>
    ))}
  </div>;
}
