import type { ReactNode } from "react";
import { CalendarDays, Camera, Coins } from "lucide-react";
import { formatDate } from "@/lib/config";
import type { Round, roundStatus } from "@/lib/content";

export function PageHeading({ title, description, action }: {
  title: string; description?: string; action?: ReactNode;
}) {
  return <header className="page-heading">
    <div className="heading-copy"><h1>{title}</h1>{description && <p>{description}</p>}</div>
    {action}
  </header>;
}

export function Empty({ children, icon: Icon = Camera }: { children: ReactNode; icon?: typeof Camera }) {
  return <div className="empty"><Icon size={28} /> <div>{children}</div></div>;
}

export function RoundBadge({ status }: { status: ReturnType<typeof roundStatus> }) {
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
