import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";
import { PendingNavigation } from "@/components/nav";
import { Empty, Gold, PageHeading } from "@/components/ui";
import { momentPrizeBudget, momentPrizes } from "@/lib/campaign-awards";
import { formatDate } from "@/lib/config";
import { getCampaign, getResults, getRounds, pilotHasEnded } from "@/lib/content";

export const metadata: Metadata = { title: "Khoảnh khắc" };
export const dynamic = "force-dynamic";

function AwaitingAwards() {
  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Khoảnh khắc FoxEco" description="Một chuyến đi có thêm bạn hay một kiện hàng đến tay đúng lúc. Bạn nhớ nhất chuyện nào?" />
    <section className="surface round-detail" aria-labelledby="co-cau-khoanh-khac">
      <div className="round-top"><h2 id="co-cau-khoanh-khac">Cơ cấu giải Khoảnh khắc</h2><Gold amount={momentPrizeBudget} /></div>
      {momentPrizes.map(prize => <div key={prize.title} className="week-item">
        <Trophy size={19} aria-hidden="true" />
        <div><h3>{prize.title}</h3><p><strong>{prize.count} suất × {prize.gold} Gold</strong></p><p>{prize.selection}</p></div>
      </div>)}
    </section>
    <div className="page-section"><Empty icon={Trophy}>
      <p>BTC công bố giải Khoảnh khắc một lần, sau khi cả 3 tuần minigame kết thúc.</p>
      <Link href="/minigame#the-le" className="text-link">Xem cách chia sẻ câu chuyện <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </Empty></div>
  </div>;
}

export default async function Moments() {
  const campaign = await getCampaign();
  const publishedAt = campaign?.awards_article_published_at;
  if (!campaign || campaign.status === "draft" || !publishedAt || new Date(publishedAt) > new Date()) return <AwaitingAwards />;

  const rounds = await getRounds();
  if (!pilotHasEnded(rounds)) return <AwaitingAwards />;
  const results = await getResults();
  if (!campaign.awards_article_body && !results.length) return <AwaitingAwards />;

  return <div className="shell page narrow">
    <article className="surface awards-article">
      <PageHeading icon={Trophy} tone="sun" title={campaign.awards_article_title} />
      <time className="muted" dateTime={new Date(publishedAt).toISOString()}>{formatDate(publishedAt)}</time>
      {campaign.awards_article_body && <p className="multiline">{campaign.awards_article_body}</p>}
      {results.length > 0 && <ul className="award-results">
        {results.map(result => <li key={result.id} className="result-card">
          <div>
            <h2>{result.award_label}</h2>
            <p>{result.display_name}</p>
          </div>
          <Gold amount={result.gold_amount} />
        </li>)}
      </ul>}
    </article>
  </div>;
}
