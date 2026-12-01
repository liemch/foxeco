import type { ReactNode } from "react";
import { CalendarDays, Camera, CircleHelp, Coins, ExternalLink, Leaf, type LucideIcon } from "lucide-react";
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

export function RoundDetails({ round, groupUrl, featured = false }: { round: Round; groupUrl?: string; featured?: boolean }) {
  return <article className={featured ? "surface round-detail round-featured" : "surface round-detail"} id={round.id}>
    <div className="round-top"><RoundBadge round={round} /><Gold amount={round.gold_budget} /></div>
    <h2>{round.name}</h2><RoundDate round={round} />
    {round.goal && <p>{round.goal}</p>}
    {round.announcement && <div className="notice"><Leaf size={18} /><span>{round.announcement}</span></div>}
    {(round.rules || groupUrl) && <details open={featured}>
      <summary><CircleHelp size={17} /> Thể lệ</summary>
      {round.rules && <p className="multiline">{round.rules}</p>}
      {groupUrl && <p className="rules-group"><a className="text-link" href={groupUrl} target="_blank" rel="noopener noreferrer">
        Xem nhóm trung tâm <ExternalLink size={15} aria-hidden="true" />
      </a></p>}
    </details>}
    {round.survey_url && <div className="actions">
      <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="button outline">Mở khảo sát</a>
    </div>}
  </article>;
}
