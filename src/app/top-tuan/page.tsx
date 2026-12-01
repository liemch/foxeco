import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, ExternalLink, Trophy } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Empty, PageHeading } from "@/components/ui";
import { topPrize } from "@/lib/campaign-awards";
import { currentWeek, formatDate, validWeek, weekLabel } from "@/lib/config";
import { getRounds } from "@/lib/content";
import { forumUrl } from "@/lib/forum";
import { getWeeklyTop, topWeeks } from "@/lib/weekly-top";

export const metadata: Metadata = { title: "Top tuần" };
export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: PageProps<"/top-tuan">) {
  const current = currentWeek();
  const param = (await searchParams).week;
  const chosen = validWeek(typeof param === "string" ? param : undefined);
  const [saved, rounds] = await Promise.all([topWeeks(), getRounds()]);
  const schedule = rounds.map(round => ({ round, week: currentWeek(new Date(round.starts_at)) }));
  const surveyWeeks = schedule.filter(({ round }) => round.survey_results);
  const latest = [...saved, ...surveyWeeks.map(item => item.week)].sort().at(-1);
  const week = chosen ?? latest ?? current;
  const top = await getWeeklyTop(week);
  const weeks = [...new Set([current, week, ...saved, ...schedule.map(item => item.week)])].sort().reverse();
  const surveyResults = surveyWeeks.filter(item => item.week === week);

  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Top tuần FoxEco"
      description={`Mỗi tuần, ${topPrize.count} bài đứng đầu nhận ${topPrize.gold} Gold mỗi suất. Chọn tuần để xem bảng Top và kết quả giải Góp ý hay.`} />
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
    })}</ol> : <Empty icon={Trophy}>Những bài nổi bật sẽ hiện ở đây khi BTC công bố Top của tuần này.</Empty>}
    <section className="page-section surface round-detail" aria-labelledby="survey-results">
      <h2 id="survey-results">Kết quả khảo sát nhận Gold</h2>
      {surveyResults.length ? surveyResults.map(({ round }) => <p key={round.id} className="multiline">{round.survey_results}</p>)
        : <p className="muted">BTC sẽ cập nhật người nhận Gold sau khi đối soát kết quả tuần này.</p>}
      <div className="actions"><Link href="/minigame#lich-tuan" className="button outline">
        <ClipboardList size={17} aria-hidden="true" /> Xem khảo sát theo tuần<PendingNavigation />
      </Link></div>
    </section>
  </div>;
}
