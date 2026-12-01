import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import { Gold, RoundBadge, RoundDate } from "@/components/ui";
import { MinigamePrizes } from "@/components/minigame-prizes";
import { MinigameRules } from "@/components/minigame-rules";
import { MinigameStatus } from "@/components/minigame-status";
import { PendingNavigation } from "@/components/nav";
import { RecordView } from "@/components/record-view";
import { activityPrize, feedbackPrize, topPrize, weekActivities, weeklyPrizeBudget } from "@/lib/campaign-awards";
import { defaultMinigameCopy } from "@/lib/campaign-copy";
import { getCampaign, getRounds, minigamePhase, pilotWeeks, roundStatus } from "@/lib/content";
import { webUrl } from "@/lib/config";
import { roundTopKey } from "@/lib/top-periods";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

const pageLinks = [
  ["#ket-qua", "Cơ cấu giải"],
  ["#lich-tuan", "Lịch Minigame"],
  ["#the-le", "Thể lệ"],
  ["#don-hop-le", "Cách xét Top đơn"],
  ["#tim-hieu-foxeco", "Tìm hiểu FoxEco"],
] as const;

const activityIcons = { 1: "lucky-draw", 2: "kahoot", 3: "bgd" } as const;

const orderChecks = [
  {
    title: "Đơn hợp lệ",
    text: "Tính cả đơn Giao hàng đã giao xong và chuyến Đi chung xe đã đến nơi trên FoxEco. BTC đối soát mã đơn hoặc mã chuyến, người tham gia và trạng thái hoàn tất, đồng thời loại bản ghi trùng, dữ liệu thử, bản nháp và giao dịch đã hủy.",
  },
  {
    title: "Tính theo đợt hoàn tất",
    text: "Dùng giờ giao xong hoặc giờ đến nơi, từ giờ mở đến trước giờ kết thúc đợt thi theo giờ Việt Nam. Đơn hoặc chuyến tạo trước đó được tính vào đợt hoàn tất.",
  },
  {
    title: "Tính cho cả hai bên",
    text: "Mỗi đơn hoặc chuyến hợp lệ được cộng một lượt cho người giúp và một lượt cho người được giúp. Mỗi người được tính một lần cho cùng một mã đơn hoặc mã chuyến.",
  },
  {
    title: "Xếp hạng theo số đơn hợp lệ",
    text: `BTC xếp từ nhiều đến ít và trao tối đa ${topPrize.count} suất, mỗi suất ${topPrize.gold} Gold. Khi bằng số đơn, ưu tiên người đạt mốc đó sớm hơn. Nếu mốc bằng nhau, BTC bốc thăm giữa những người đồng hạng và lưu kết quả đối soát.`,
  },
] as const;

export default async function Minigame() {
  const [rounds, campaign] = await Promise.all([getRounds(), getCampaign()]);
  const publicCampaign = campaign && campaign.status !== "draft" ? campaign : undefined;
  const groupUrl = webUrl(publicCampaign?.participation_group_url ?? undefined)?.href;
  const now = new Date();
  const closed = publicCampaign?.status === "closed";
  const phase = minigamePhase(rounds, closed, now);
  const active = phase.kind === "open" ? phase.round : undefined;
  const visibleWeeks = pilotWeeks.filter(week => week === 1 || rounds.some(round => round.pilot_week === week));
  return <div className="shell page minigame-page" id="lich">
    <MinigameStatus phase={phase} onMinigamePage />
    <header className="minigame-cover">
      <div>
        <h1>{publicCampaign?.title || defaultMinigameCopy.title}</h1>
        <p>{publicCampaign?.summary || defaultMinigameCopy.summary}</p>
      </div>
      <nav className="minigame-quick-links" aria-label="Nội dung Minigame">
        {pageLinks.map(([href, title]) => <a href={href} key={href}>{title}<ArrowDownRight size={17} aria-hidden="true" /></a>)}
      </nav>
    </header>
    {active && <RecordView round={active.id} />}
    <MinigamePrizes />
    <section className="page-section schedule" aria-labelledby="lich-tuan">
      <div className="section-heading">
        <h2 id="lich-tuan">Lịch Minigame</h2>
        <p>Mỗi đợt kéo dài từ 1 đến 2 tuần theo lịch BTC công bố. Giải Góp ý hay dành cho phản hồi chân thật, có tình huống cụ thể.</p>
        {visibleWeeks.length === 1 && <p>Thông tin các đợt tiếp theo sẽ hiện sau khi Đợt 1 kết thúc và BTC công bố lịch.</p>}
      </div>
      <div className="pilot-weeks">
        {visibleWeeks.map(week => {
          const round = rounds.find(item => item.pilot_week === week);
          const activity = weekActivities[week];
          const topUrl = round && `/top-tuan?week=${roundTopKey(round)}`;
          return <article id={round?.id ?? `tuan-${week}`} key={week} className="pilot-week"
            aria-current={active?.pilot_week === week ? "true" : undefined}>
            <header className="round-overview">
              <h3>Đợt {week}</h3>
              {round ? <>
                <RoundBadge status={closed ? "ended" : roundStatus(round, now)} />
                <RoundDate round={round} />
              </> : <span className="status">Chờ công bố lịch</span>}
              <Gold amount={weeklyPrizeBudget} />
            </header>
            <div>
              {round?.goal && <p className="round-goal multiline">{round.goal}</p>}
              <div className="round-activities">
                <div>
                  <h4 className="round-activity-title">
                    <Image src={`/illustrations/minigame/${activityIcons[week]}.webp`} alt="" width={40} height={40}
                      className="minigame-sticker" unoptimized />
                    <span>{activity.title}</span>
                  </h4>
                  <p className="round-allocation">{activityPrize.count} suất × {activityPrize.gold} Gold</p>
                  <p>{activity.selection}</p>
                  {round?.announcement && <p className="multiline">{round.announcement}</p>}
                </div>
                <div>
                  <h4>Top đơn hợp lệ</h4>
                  <p className="round-allocation">{topPrize.count} suất × {topPrize.gold} Gold</p>
                  {round?.awards && <p className="multiline">{round.awards}</p>}
                  {topUrl && <Link href={topUrl} className="text-link">Xem bảng Top <ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>}
                </div>
                <div>
                  <h4>Góp ý hay</h4>
                  <p className="round-allocation">{feedbackPrize.count} suất × {feedbackPrize.gold} Gold</p>
                  {round?.survey_url ? <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="text-link">Mở khảo sát Đợt {week} <ArrowRight size={15} aria-hidden="true" /></a>
                    : <p className="muted">Chờ công bố biểu mẫu.</p>}
                  {topUrl && round?.survey_results && <Link href={`${topUrl}#survey-results`} className="text-link">
                    Xem kết quả khảo sát<PendingNavigation />
                  </Link>}
                </div>
              </div>
            </div>
          </article>;
        })}
      </div>
    </section>

    <MinigameRules rules={publicCampaign?.shared_rules || defaultMinigameCopy.sharedRules} groupUrl={groupUrl} />
    <section className="page-section eligible-orders" aria-labelledby="don-hop-le">
      <div className="section-heading">
        <h2 id="don-hop-le">Cách xét Top đơn theo đợt</h2>
        <p>BTC cộng dồn số đơn trong cả đợt và chốt giải sau khi đợt kết thúc.</p>
      </div>
      <ol className="order-checks">
        {orderChecks.map(({ title, text }) => <li key={title}>
          <h3>{title}</h3><p>{text}</p>
        </li>)}
      </ol>
    </section>

    <section className="page-section surface minigame-about" aria-labelledby="tim-hieu-foxeco">
      <div>
        <h2 id="tim-hieu-foxeco">Tìm hiểu FoxEco</h2>
        <p>Mang giúp một tập hồ sơ hay tìm người đi làm cùng tuyến. Xem cách đồng nghiệp giúp nhau qua hai tình huống quen thuộc.</p>
      </div>
      <Link href="/huong-dan" className="button outline">Khám phá FoxEco <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </section>
  </div>;
}
