import type { Metadata } from "next";
import { CalendarDays, Trophy } from "lucide-react";
import { Empty, Gold, PageHeading, RoundDetails } from "@/components/ui";
import { RecordView } from "@/components/record-view";
import { getCampaign, getResults, getRounds, roundStatus } from "@/lib/content";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

export default async function Minigame() {
  const [rounds, results, campaign] = await Promise.all([getRounds(), getResults(), getCampaign()]);
  const featured = rounds.find(round => roundStatus(round) === "open") ?? rounds.find(round => roundStatus(round) === "upcoming") ?? rounds.at(-1);
  const others = rounds.filter(round => round.id !== featured?.id);
  return <div className="shell page">
    <PageHeading icon={CalendarDays} tone="sun" title={campaign?.status === "draft" ? "Lịch minigame" : campaign?.title || "Lịch minigame"}
      description={campaign?.status !== "draft" ? campaign?.summary : "Theo dõi lịch và thể lệ từng đợt."} />
    {featured ? <><RecordView round={featured.id} /><RoundDetails round={featured} featured /></> : <Empty icon={CalendarDays}>BTC chưa công bố lịch minigame.</Empty>}
    {others.length > 0 && <section className="page-section"><h2>Các đợt khác</h2><div className="round-grid">{others.map(round => <RoundDetails round={round} key={round.id} />)}</div></section>}
    <section className="page-section" id="ket-qua"><h2>Kết quả minigame</h2>
      {results.length === 0 ? <Empty icon={Trophy}>BTC chưa công bố kết quả.</Empty> : <div className="results-grid">
        {results.map(result => <article key={result.id} className="surface result-card">
          <span className="feature-icon"><Trophy size={22} /></span>
          <div><p className="muted">{rounds.find(round => round.id === result.round_id)?.name}</p><h3>{result.award_label}</h3><p>{result.display_name}</p></div>
          <Gold amount={result.gold_amount} />
        </article>)}
      </div>}
    </section>
  </div>;
}
