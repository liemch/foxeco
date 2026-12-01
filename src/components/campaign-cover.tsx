import Image from "next/image";
import type { ReactNode } from "react";

const coverAlt = {
  "top-theo-dot": "Cáo FoxEco kiểm tra danh sách đơn đã hoàn thành",
  "khoanh-khac": "Hai chú cáo treo ảnh kỷ niệm lên bảng",
};

export function CampaignCover({ topic, title, description, action }: {
  topic: keyof typeof coverAlt;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return <header className={`campaign-cover campaign-cover-${topic}`}>
    <div className="campaign-cover-copy">
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      {action && <div className="campaign-cover-action">{action}</div>}
    </div>
    <Image src={`/illustrations/${topic}.webp`} alt={coverAlt[topic]} width={840} height={630}
      className="campaign-cover-art" sizes="(max-width: 570px) 114px, (max-width: 830px) 30vw, 270px" priority />
  </header>;
}
