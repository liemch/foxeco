import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AwardsArticleBody } from "@/components/awards-article-body";
import { CampaignCover } from "@/components/campaign-cover";
import { PendingNavigation } from "@/components/nav";
import { Gold } from "@/components/ui";
import { momentPrizeBudget, momentPrizes } from "@/lib/campaign-awards";
import { formatDate } from "@/lib/config";
import { getCampaign, getPublishedAwardsArticle, getRounds } from "@/lib/content";

export const metadata: Metadata = { title: "Khoảnh khắc" };
export const dynamic = "force-dynamic";

function AwaitingAwards() {
  return <div className="shell page narrow">
    <CampaignCover topic="khoanh-khac" title="Khoảnh khắc FoxEco"
      description="Trong Đợt 1, đăng câu chuyện Đi chung xe hoặc Giao hàng kèm ít nhất một ảnh trải nghiệm thật. Đăng trong mục Cải tiến mỗi ngày trên TechHub, gắn tag FoxEco và thêm #ISC ở cuối bài. BTC công bố giải cùng kết quả Đợt 1."
      action={<Link href="/minigame#the-le-1" className="button primary">Thể lệ đăng bài trên TechHub <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>} />
    <section className="round-detail prize-ledger" aria-labelledby="co-cau-khoanh-khac">
      <div className="round-top"><h2 id="co-cau-khoanh-khac">Cơ cấu giải Khoảnh khắc</h2><Gold amount={momentPrizeBudget} /></div>
      {momentPrizes.map(prize => <article key={prize.title} className="moment-prize">
        <div><h3>{prize.title}</h3><p>{prize.selection}</p></div>
        <strong>{prize.count} suất × {prize.gold} Gold</strong>
      </article>)}
    </section>
  </div>;
}

export default async function Moments() {
  const [campaign, rounds] = await Promise.all([getCampaign(), getRounds()]);
  const article = await getPublishedAwardsArticle(campaign, rounds);
  if (!article) return <AwaitingAwards />;
  const { title, body, publishedAt, results } = article;

  return <div className="shell page narrow">
    <article className="surface awards-article">
      <CampaignCover topic="khoanh-khac" title={title} />
      <time className="muted" dateTime={publishedAt.toISOString()}>{formatDate(publishedAt)}</time>
      {body && <AwardsArticleBody body={body} />}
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
