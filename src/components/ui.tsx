import type { ReactNode } from "react";
import { CalendarDays, Camera, Coins, type LucideIcon } from "lucide-react";
import { formatDate } from "@/lib/config";
import { roundStatus, type Round } from "@/lib/content";

export function PageHeading({ title, description, action, icon: Icon, tone = "mint" }: {
  title: string; description?: string; action?: ReactNode; icon?: LucideIcon; tone?: "mint" | "violet" | "peach" | "sun";
}) {
  return <div className={Icon ? `page-heading illustrated-heading heading-${tone}` : "page-heading"}>
    {Icon && <span className="heading-icon" aria-hidden="true"><Icon size={29} strokeWidth={2} /></span>}
    <div className="heading-copy"><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {action}
  </div>;
}

export function Empty({ children, icon: Icon = Camera }: { children: ReactNode; icon?: typeof Camera }) {
  return <div className="empty"><Icon size={28} /> <div>{children}</div></div>;
}

export function RoundBadge({ round }: { round: Round }) {
  const status = roundStatus(round);
  return <span className={`status ${status}`}><span />{{ open: "Đang diễn ra", upcoming: "Sắp mở", ended: "Đã kết thúc" }[status]}</span>;
}

export function Gold({ amount }: { amount: number }) {
  return <span className="gold"><Coins size={18} /> {amount.toLocaleString("vi-VN")} Gold</span>;
}

export function RoundDate({ round }: { round: Round }) {
  return <span className="round-date"><CalendarDays size={17} />
    {formatDate(round.starts_at, true)} – {formatDate(round.ends_at, true)}
  </span>;
}
