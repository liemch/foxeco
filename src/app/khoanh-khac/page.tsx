import type { Metadata } from "next";
import { Trophy } from "lucide-react";
import { Empty, Gold, PageHeading } from "@/components/ui";
import { formatDate } from "@/lib/config";
import { getCampaign, getResults, getRounds } from "@/lib/content";

export const metadata: Metadata = { title: "Khoảnh khắc" };
export const dynamic = "force-dynamic";

function AwaitingAwards() {
  return <div className="shell page narrow">
    <PageHeading icon={Trophy} tone="sun" title="Khoảnh khắc FoxEco" />
    <Empty icon={Trophy}>BTC chưa công bố giải thưởng Khoảnh khắc.</Empty>
  </div>;
}

export default async function Moments() {
  const campaign = await getCampaign();
  const publishedAt = campaign?.awards_article_published_at;
  if (!campaign || campaign.status === "draft" || !publishedAt || new Date(publishedAt) > new Date()) return <AwaitingAwards />;

  const [results, rounds] = await Promise.all([getResults(), getRounds()]);
  if (!campaign.awards_article_body && !results.length) return <AwaitingAwards />;
  const roundNames = new Map(rounds.map(round => [round.id, round.name]));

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
            <p className="muted">{roundNames.get(result.round_id)}</p>
          </div>
          <Gold amount={result.gold_amount} />
        </li>)}
      </ul>}
    </article>
  </div>;
}
