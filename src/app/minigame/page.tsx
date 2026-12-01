import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Trophy } from "lucide-react";
import { Empty, PageHeading, RoundDetails } from "@/components/ui";
import { RecordView } from "@/components/record-view";
import { getCampaign, getRounds, roundStatus } from "@/lib/content";
import { webUrl } from "@/lib/config";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

export default async function Minigame() {
  const [rounds, campaign] = await Promise.all([getRounds(), getCampaign()]);
  const featured = rounds.find(round => roundStatus(round) === "open") ?? rounds.find(round => roundStatus(round) === "upcoming") ?? rounds.at(-1);
  const others = rounds.filter(round => round.id !== featured?.id);
  const groupUrl = webUrl(campaign?.participation_group_url ?? undefined)?.href;
  return <div className="shell page" id="lich">
    <PageHeading icon={CalendarDays} tone="sun" title={campaign?.status === "draft" ? "Lịch minigame" : campaign?.title || "Lịch minigame"}
      description={campaign?.status !== "draft" ? campaign?.summary : "Theo dõi lịch và thể lệ từng đợt."} />
    {featured ? <><RecordView round={featured.id} /><RoundDetails round={featured} groupUrl={groupUrl} featured /></> : <Empty icon={CalendarDays}>BTC chưa công bố lịch minigame.</Empty>}
    {others.length > 0 && <section className="page-section"><h2>Các đợt khác</h2><div className="round-grid">{others.map(round => <RoundDetails round={round} groupUrl={groupUrl} key={round.id} />)}</div></section>}
    <div className="page-section" id="ket-qua">
      <Link className="button outline" href="/khoanh-khac"><Trophy size={17} /> Xem công bố giải Khoảnh khắc</Link>
    </div>
  </div>;
}
