import type { Metadata } from "next";
import { CalendarDays, ExternalLink, Trophy } from "lucide-react";
import { Empty, PageHeading } from "@/components/ui";
import { currentWeek, formatDate, validWeek, weekLabel } from "@/lib/config";
import { forumUrl } from "@/lib/forum";
import { getWeeklyTop, topWeeks } from "@/lib/weekly-top";

export const metadata: Metadata = { title: "Top tuần" };
export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: PageProps<"/top-tuan">) {
  const current = currentWeek();
  const param = (await searchParams).week;
  const chosen = validWeek(typeof param === "string" ? param : undefined);
  const saved = await topWeeks();
  const week = chosen ?? saved[0] ?? current;
  const top = await getWeeklyTop(week);
  const weeks = [...new Set([current, week, ...saved])].sort().reverse();

  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Top tuần FoxEco" description="Các bài dự thi nổi bật do BTC công bố." />
    <section className="surface rank-head">
      <form action="/top-tuan" className="filter-bar">
        <label><CalendarDays size={17} /> Chọn tuần<select key={week} name="week" defaultValue={week}>
          {weeks.map(day => <option value={day} key={day}>{weekLabel(day)} · {day.slice(0,4)}{day === current ? " (hiện tại)" : ""}</option>)}
        </select></label>
        <button type="submit" className="button outline">Xem</button>
      </form>
      {top && <p className="muted">Cập nhật {formatDate(top.updated_at, true)}</p>}
    </section>
    {top ? <ol className="rank-list">{top.entries.map(entry => {
      const href = forumUrl(entry.forum_post_url);
      return <li className="surface rank-row" key={entry.rank} data-rank={entry.rank}>
        <span className={`rank-number rank-${entry.rank}`} aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
        <div className="rank-copy">
          <h2>{href ? <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
            {entry.title} <ExternalLink size={15} aria-hidden="true" />
          </a> : entry.title}</h2>
          <p className="muted">{entry.display_name}</p>
        </div>
        {entry.score != null && <span className="rank-score">{entry.score.toLocaleString("vi-VN")} điểm</span>}
      </li>;
    })}</ol> : <Empty icon={Trophy}>BTC chưa công bố Top tuần</Empty>}
  </div>;
}
