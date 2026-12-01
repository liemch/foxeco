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
    image: "/illustrations/giao-hang-thanh-cong.webp",
  },
  {
    id: "di-chung-xe",
    href: "/huong-dan/di-chung-xe",
    title: "Đi chung xe",
    description: "Còn chỗ trên xe hay cần đi nhờ? Tìm đồng nghiệp có cùng tuyến.",
    label: "Cách đi chung xe",
    image: "/illustrations/di-chung-xe.webp",
  },
] as const;

export function FeatureLinks() {
  return <div className="feature-grid feature-links">
    {features.map(({ id, href, title, description, label, image }) => (
      <div className="feature-link-group" key={id} id={id}>
        <Link href={href} className="feature-card">
          <Image src={image} alt="" width={1120} height={630} sizes="(max-width: 760px) 43vw, 245px" className="feature-art" />
          <div className="feature-copy">
            <h3>{title}</h3>
            <p>{description}</p>
            <span className="feature-action">{label} <ArrowRight size={15} aria-hidden="true" /></span>
          </div>
          <PendingNavigation />
        </Link>
        <Link href={`${href}#video-demo`} className="text-link feature-video-link" aria-label={`Xem video demo ${title}`}>
          <PlayCircle size={18} aria-hidden="true" /> Xem video demo<PendingNavigation />
        </Link>
      </div>
    ))}
  </div>;
}
