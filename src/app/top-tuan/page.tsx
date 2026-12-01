import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, ExternalLink, Trophy } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Empty, PageHeading } from "@/components/ui";
import { topPrize } from "@/lib/campaign-awards";
import { formatDate, validWeek } from "@/lib/config";
import { getRounds } from "@/lib/content";
import { forumUrl } from "@/lib/forum";
import { topPeriods } from "@/lib/top-periods";
import { getWeeklyTop, topWeeks } from "@/lib/weekly-top";

export const metadata: Metadata = { title: "Top theo đợt" };
export const dynamic = "force-dynamic";

export default async function Leaderboard({ searchParams }: PageProps<"/top-tuan">) {
  const param = (await searchParams).week;
  const chosen = validWeek(typeof param === "string" ? param : undefined);
  const [saved, rounds] = await Promise.all([topWeeks(), getRounds()]);
  const { key, options, round } = topPeriods(rounds, saved, chosen);
  const top = key ? await getWeeklyTop(key) : null;

  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Top theo đợt"
      description={`Mỗi đợt, tối đa ${topPrize.count} người có nhiều đơn hợp lệ nhất nhận ${topPrize.gold} Gold mỗi suất. Đơn gồm cả Giao hàng đã giao xong và Đi chung xe đã đến nơi, tính cho người giúp lẫn người được giúp.`} />
    <p className="top-rule-link muted">BTC có thể cập nhật bảng Top hằng ngày bằng cách đồng bộ Google Sheets. Số đơn được cộng dồn trong cả đợt và BTC chốt giải khi đợt kết thúc.</p>
    <p className="top-rule-link"><Link href="/minigame#don-hop-le" className="text-link">Xem cách xét đơn hợp lệ<PendingNavigation /></Link></p>
    <section className="surface rank-head">
      {key ? <form action="/top-tuan" className="filter-bar">
        <label><CalendarDays size={17} /> Chọn đợt<select key={key} name="week" defaultValue={key}>
          {options.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <button type="submit" className="button outline">Xem</button>
      </form> : <p className="muted">BTC sẽ cập nhật lịch từng đợt.</p>}
      {top && <p className="muted">{top.entries[0]?.valid_orders == null && "Top bài viết · "}Đồng bộ gần nhất {formatDate(top.updated_at, true)}</p>}
    </section>
    {top ? <ol className="rank-list">{top.entries.map(entry => {
      const orders = entry.valid_orders;
      const href = orders == null ? forumUrl(entry.forum_post_url ?? "") : null;
      const title = orders == null ? entry.title : entry.display_name;
      return <li className="surface rank-row" key={entry.rank} data-rank={entry.rank}>
        <span className={`rank-number rank-${entry.rank}`} aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
        <div className="rank-copy">
          <h2>{href ? <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
            {title} <ExternalLink size={15} aria-hidden="true" />
          </a> : title}</h2>
          {orders == null && <p className="muted">{entry.display_name}</p>}
        </div>
        {orders != null ? <span className="rank-score">{orders.toLocaleString("vi-VN")} đơn</span>
          : entry.score != null && <span className="rank-score">{entry.score.toLocaleString("vi-VN")} điểm</span>}
      </li>;
    })}</ol> : <Empty icon={Trophy}>Bảng Top sẽ hiện ở đây khi BTC công bố dữ liệu của đợt.</Empty>}
    <section className="page-section surface round-detail" aria-labelledby="survey-results">
      <h2 id="survey-results">Kết quả khảo sát nhận Gold</h2>
      {round?.survey_results ? <p className="multiline">{round.survey_results}</p>
        : <p className="muted">BTC sẽ cập nhật người nhận Gold sau khi đối soát kết quả của đợt.</p>}
      <div className="actions"><Link href="/minigame#lich-tuan" className="button outline">
        <ClipboardList size={17} aria-hidden="true" /> Xem khảo sát theo đợt<PendingNavigation />
      </Link></div>
    </section>
  </div>;
}
