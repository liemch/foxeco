import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Camera, CircleHelp, Clock3, Coins, Leaf, Package, PenLine, Trophy, UsersRound, type LucideIcon } from "lucide-react";
import { categories, formatDate, type Category } from "@/lib/config";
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

export function CategoryBadge({ category }: { category: Category }) {
  const Icon = category === "gui-hang" ? Package : UsersRound;
  return <span className={`category ${category}`}><Icon size={15} />{categories[category]}</span>;
}

export function Gold({ amount }: { amount: number }) {
  return <span className="gold"><Coins size={18} /> {amount.toLocaleString("vi-VN")} Gold</span>;
}

export function RoundDate({ round }: { round: Round }) {
  return <span className="round-date"><CalendarDays size={17} />
    {formatDate(round.starts_at, true)} – {formatDate(round.ends_at, true)}
  </span>;
}

export function PrimaryEntry() {
  return <Link href="/khoanh-khac/moi" className="button primary"><PenLine size={18} /> Gửi bài dự thi</Link>;
}

export function RoundDetails({ round, featured = false }: { round: Round; featured?: boolean }) {
  return <article className={featured ? "surface round-detail round-featured" : "surface round-detail"} id={round.id}>
    <div className="round-top"><RoundBadge round={round} /><Gold amount={round.gold_budget} /></div>
    <h2>{round.name}</h2><RoundDate round={round} />
    {round.goal && <p>{round.goal}</p>}
    {round.announcement && <div className="notice"><Leaf size={18} /><span>{round.announcement}</span></div>}
    {round.rules && <details><summary><CircleHelp size={17} /> Thể lệ</summary><p className="multiline">{round.rules}</p></details>}
    {round.awards && <details><summary><Trophy size={17} /> Giải thưởng</summary><p className="multiline">{round.awards}</p></details>}
    <div className="actions">
      {round.accepting ? <Link href={`/khoanh-khac/moi?round=${round.id}`} className="button primary"><PenLine size={17} /> Gửi bài đợt này</Link>
        : roundStatus(round) === "open" ? <span className="muted"><Clock3 size={15} /> Tạm dừng nhận bài</span> : null}
      {round.survey_url && <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="button outline">Mở khảo sát</a>}
    </div>
  </article>;
}
