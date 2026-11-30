import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Heart, Trophy } from "lucide-react";
import { CategoryBadge, Empty, PageHeading } from "@/components/ui";
import { currentWeek, formatDate, validWeek, weekLabel } from "@/lib/config";
import { getRank, rankWeeks } from "@/lib/rank";

export const metadata: Metadata = { title: "Top tuần" };
export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: PageProps<"/top-tuan">) {
  const current = currentWeek();
  const param = (await searchParams).week;
  const chosen = validWeek(typeof param === "string" ? param : undefined);
  const week = chosen && chosen <= current ? chosen : current;
  const [{ entries, finalized }, saved] = await Promise.all([getRank(week), rankWeeks()]);
  const weeks = [...new Set([week, ...saved])].sort().reverse();
  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Top 10 khoảnh khắc" description="Bảng xếp hạng ghi nhận tương tác theo tuần. BTC xét giải Gold theo thể lệ từng giải."
      action={<Link href="/khoanh-khac" className="button outline">Xem bảng tin</Link>} />
    <section className="surface rank-head">
      <form action="/top-tuan" className="filter-bar">
        <label><CalendarDays size={17} /> Chọn tuần<select name="week" defaultValue={week}>
          {weeks.map(day => <option value={day} key={day}>{weekLabel(day)} · {day.slice(0,4)}{day === current ? " (hiện tại)" : ""}</option>)}
        </select></label>
        <button type="submit" className="button outline">Xem</button>
      </form>
      <div><span className={`status ${finalized ? "approved" : "pending"}`}>{finalized ? "Đã chốt" : week === current ? "Tạm tính" : "Chờ BTC chốt"}</span>
        {finalized && <p className="muted">{formatDate(finalized, true)}</p>}</div>
    </section>
    {entries.length ? <ol className="rank-list">{entries.map(entry => <li className="surface rank-row" key={entry.id} data-rank={entry.rank}>
      <span className={`rank-number rank-${entry.rank}`} aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
      <div className="rank-copy">
        <h2>{entry.author_name || "Bài đã ẩn"}</h2>
        {entry.category && <CategoryBadge category={entry.category} />}
        {entry.body && <p className="rank-excerpt">{entry.body}</p>}
      </div>
      <div className="rank-score"><Heart size={18} /> {entry.points}</div>
    </li>)}</ol> : <Empty icon={Trophy}>Tuần này chưa có bài đủ điều kiện xếp hạng.</Empty>}
  </div>;
}
