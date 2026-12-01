import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, ClipboardList, Gamepad2, PackageCheck, PawPrint, Trophy, UsersRound } from "lucide-react";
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
  { href: "#ket-qua", title: "Cơ cấu giải", Icon: Trophy },
  { href: "#the-le", title: "Thể lệ", Icon: BookOpen },
  { href: "#don-hop-le", title: "Cách xét Top đơn", Icon: PackageCheck },
  { href: "#lich-tuan", title: "Lịch 3 đợt", Icon: CalendarDays },
  { href: "#tim-hieu-foxeco", title: "Tìm hiểu FoxEco", Icon: PawPrint },
] as const;

const orderChecks = [
  {
    title: "Đơn hợp lệ",
    Icon: PackageCheck,
    text: "Tính cả đơn Giao hàng đã giao xong và chuyến Đi chung xe đã đến nơi trên FoxEco. BTC đối soát mã đơn hoặc mã chuyến, người tham gia và trạng thái hoàn tất, đồng thời loại bản ghi trùng, dữ liệu thử, bản nháp và giao dịch đã hủy.",
  },
  {
    title: "Tính theo đợt hoàn tất",
    Icon: CalendarDays,
    text: "Dùng giờ giao xong hoặc giờ đến nơi, từ giờ mở đến trước giờ kết thúc đợt thi theo giờ Việt Nam. Đơn hoặc chuyến tạo trước đó được tính vào đợt hoàn tất.",
  },
  {
    title: "Tính cho cả hai bên",
    Icon: UsersRound,
    text: "Mỗi đơn hoặc chuyến hợp lệ được cộng một lượt cho người giúp và một lượt cho người được giúp. Mỗi người được tính một lần cho cùng một mã đơn hoặc mã chuyến.",
  },
  {
    title: "Xếp hạng theo số đơn hợp lệ",
    Icon: Trophy,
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
  return <div className="shell page minigame-page" id="lich">
    <MinigameStatus phase={phase} onMinigamePage />
    <header className="minigame-cover">
      <div className="minigame-cover-copy">
        <h1>{publicCampaign?.title || defaultMinigameCopy.title}</h1>
        <p>{publicCampaign?.summary || defaultMinigameCopy.summary}</p>
        <nav className="minigame-quick-links" aria-label="Nội dung Minigame">
          {pageLinks.map(({ href, title, Icon }) => <a href={href} key={href}>
            <Icon size={17} aria-hidden="true" /> {title}
          </a>)}
        </nav>
      </div>
      <div className="minigame-cover-art">
        <Image src="/foxeco-mascot-ride.webp" alt="Cáo FoxEco chở một kiện hàng trên xe xanh" fill priority
          sizes="(max-width: 760px) 92vw, (max-width: 1250px) 42vw, 540px" />
      </div>
    </header>
    {active && <RecordView round={active.id} />}
    <MinigamePrizes />
    <MinigameRules rules={publicCampaign?.shared_rules || defaultMinigameCopy.sharedRules} groupUrl={groupUrl} />
    <section className="page-section surface minigame-about" aria-labelledby="tim-hieu-foxeco">
      <span className="feature-icon" aria-hidden="true"><PawPrint size={24} /></span>
      <div>
        <h2 id="tim-hieu-foxeco">Tìm hiểu FoxEco</h2>
        <p>Mang giúp một tập hồ sơ hay tìm người đi làm cùng tuyến. Xem cách đồng nghiệp giúp nhau qua hai tình huống quen thuộc.</p>
      </div>
      <Link href="/huong-dan" className="button outline">Khám phá FoxEco <ArrowRight size={16} aria-hidden="true" /><PendingNavigation /></Link>
    </section>

    <section className="page-section eligible-orders" aria-labelledby="don-hop-le">
      <div className="section-heading">
        <h2 id="don-hop-le">Cách xét Top đơn theo đợt</h2>
        <p>BTC cộng dồn số đơn trong cả đợt và chốt giải sau khi đợt kết thúc.</p>
      </div>
      <ol className="order-checks">
        {orderChecks.map(({ title, Icon, text }) => <li key={title}>
          <span className="feature-icon" aria-hidden="true"><Icon size={20} /></span>
          <div><h3>{title}</h3><p>{text}</p></div>
        </li>)}
      </ol>
    </section>

    <section className="page-section" aria-labelledby="lich-tuan">
      <div className="section-heading"><h2 id="lich-tuan">Lịch 3 đợt</h2><p>Mỗi đợt kéo dài từ 1 đến 2 tuần, theo lịch BTC công bố.</p></div>
      <div className="pilot-weeks">
        {pilotWeeks.map(week => {
          const round = rounds.find(item => item.pilot_week === week);
          const activity = weekActivities[week];
          const topUrl = round && `/top-tuan?week=${roundTopKey(round)}`;
          const isCurrent = active?.pilot_week === week;
          return <article id={round?.id ?? `tuan-${week}`} data-week={week} key={week} className="surface round-detail pilot-week"
            aria-current={isCurrent ? "true" : undefined}>
            <div className="round-top">
              {round ? <RoundBadge status={closed ? "ended" : roundStatus(round, now)} /> : <span className="status">Chờ công bố lịch</span>}
              <Gold amount={weeklyPrizeBudget} />
            </div>
            <h3>Đợt {week}</h3>
            {round ? <RoundDate round={round} /> : <p className="muted">BTC sẽ cập nhật ngày bắt đầu và kết thúc.</p>}
            {round?.goal && <p className="multiline">{round.goal}</p>}
            <div className="week-item">
              <Trophy size={19} aria-hidden="true" />
              <div>
                <h4>Giải Top theo đợt</h4>
                <p><strong>{topPrize.count} suất × {topPrize.gold} Gold</strong></p>
                <p>Trao cho tối đa {topPrize.count} người có nhiều đơn hợp lệ đã hoàn tất nhất trong đợt.</p>
                {round?.awards && <p className="multiline">{round.awards}</p>}
                {topUrl && <Link href={topUrl} className="text-link">Xem Top Đợt {week}<ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>}
              </div>
            </div>
            <div className="week-item">
              <ClipboardList size={19} aria-hidden="true" />
              <div>
                <h4>Giải Góp ý hay</h4>
                <p><strong>{feedbackPrize.count} suất × {feedbackPrize.gold} Gold</strong></p>
                <p>BTC chọn góp ý chân thật, có tình huống cụ thể và nêu điều hữu ích hoặc điểm cần cải thiện.</p>
                {round?.survey_url ? <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="button outline">Góp ý Đợt {week}</a>
                  : <p className="muted">Biểu mẫu sẽ hiện khi BTC công bố.</p>}
                {topUrl && round?.survey_results && <Link href={`${topUrl}#survey-results`} className="text-link">
                  Xem kết quả khảo sát<PendingNavigation />
                </Link>}
              </div>
            </div>
            <div className="week-item">
              <Gamepad2 size={19} aria-hidden="true" />
              <div>
                <h4>{activity.title}</h4>
                <p><strong>{activityPrize.count} suất × {activityPrize.gold} Gold</strong></p>
                <p>{activity.selection}</p>
                {round?.announcement && <p className="multiline">{round.announcement}</p>}
              </div>
            </div>
          </article>;
        })}
      </div>
    </section>

  </div>;
}
