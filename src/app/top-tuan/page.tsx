import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, Trophy } from "lucide-react";
import { CampaignCover } from "@/components/campaign-cover";
import { PendingNavigation } from "@/components/nav";
import { Empty } from "@/components/ui";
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
    <CampaignCover topic="top-theo-dot" title="Top theo đợt"
      description={`Mỗi đợt, tối đa ${topPrize.count} người có số lượt hợp lệ cao nhất nhận ${topPrize.gold} Gold mỗi suất. Tính cả Giao hàng và Đi chung xe đã hoàn thành, cho người giúp lẫn người được giúp.`} />
    {key && <section className="rank-head" aria-label="Bộ lọc bảng Top">
      <form action="/top-tuan" className="filter-bar">
        <label>Chọn đợt<select key={key} name="week" defaultValue={key}>
          {options.map(({ value, label }) => <option value={value} key={value}>{label}</option>)}
        </select></label>
        <button type="submit" className="button outline">Xem</button>
      </form>
      {top && <p className="muted">{top.entries[0]?.valid_orders == null && "Top bài viết · "}Đồng bộ gần nhất {formatDate(top.updated_at, true)}</p>}
    </section>}
    {top ? <ol className="rank-list">{top.entries.map(entry => {
      const validCount = entry.valid_orders;
      const href = validCount == null ? forumUrl(entry.forum_post_url ?? "") : null;
      const title = validCount == null ? entry.title : entry.display_name;
      return <li className="rank-row" key={entry.rank} data-rank={entry.rank}>
        <span className="rank-number" aria-label={`Hạng ${entry.rank}`}>{entry.rank}</span>
        <div className="rank-copy">
          <h2>{href ? <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
            {title} <ExternalLink size={15} aria-hidden="true" />
          </a> : title}</h2>
          {validCount == null && <p className="muted">{entry.display_name}</p>}
        </div>
        {validCount != null ? <span className="rank-score">{validCount.toLocaleString("vi-VN")} lượt</span>
          : entry.score != null && <span className="rank-score">{entry.score.toLocaleString("vi-VN")} điểm</span>}
      </li>;
    })}</ol> : <Empty icon={Trophy}>{key ? "BTC chưa công bố bảng Top của đợt này." : "Bảng Top sẽ hiện sau khi BTC công bố lịch và đồng bộ số liệu."}</Empty>}
    <div className="rank-note">
      <p className="muted">BTC có thể đồng bộ Google Sheets hằng ngày. Số lượt cộng dồn trong cả đợt và giải được chốt khi đợt kết thúc.</p>
      <Link href="/minigame#don-hop-le" className="text-link">Xem cách xét đơn hợp lệ <ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>
    </div>
    <section className="page-section surface round-detail" aria-labelledby="survey-results">
      <h2 id="survey-results">Kết quả khảo sát nhận Gold</h2>
      {round?.survey_results ? <p className="multiline">{round.survey_results}</p>
        : <p className="muted">BTC sẽ cập nhật người nhận Gold sau khi đối soát kết quả của đợt.</p>}
      <div className="actions"><Link href="/minigame#lich-tuan" className="button outline">
        Xem khảo sát theo đợt <ArrowRight size={16} aria-hidden="true" /><PendingNavigation />
      </Link></div>
    </section>
  </div>;
}
