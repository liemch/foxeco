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
import { defaultCampaignPrizeFund, firstRoundGame, momentPrizeBudget, momentPrizes, resolveRoundPrizePlan, roundGameTitle, roundPrizeTotal } from "@/lib/campaign-awards";
import { defaultMinigameCopy, minigameEligibility, roundRules } from "@/lib/campaign-copy";
import { getCampaign, getRounds, minigamePhase, pilotWeeks, roundStatus } from "@/lib/content";
import { techHubHome, techHubUrl } from "@/lib/config";
import { roundTopKey } from "@/lib/top-periods";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

const pageLinks = [
  ["#lich-tuan", "Lịch Minigame"],
  ["#the-le", "Thể lệ"],
  ["#ket-qua", "Cơ cấu giải"],
  ["#don-hop-le", "Cách xét Top đơn"],
  ["#tim-hieu-foxeco", "Tìm hiểu FoxEco"],
] as const;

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
    title: "Xếp hạng theo số lượt hợp lệ",
    text: "BTC xếp theo số lượt từ cao xuống thấp. Khi bằng lượt, bảng Đợt 1 tính từ CSV ưu tiên người có nhiều giao dịch đạt kiểm tra GPS hơn, sau đó ưu tiên người đạt mốc sớm hơn. Các bảng còn lại ưu tiên người đạt mốc sớm hơn khi bằng lượt. Nếu cần phân suất giải giữa những người đồng hạng, BTC bốc thăm và lưu kết quả đối soát.",
  },
] as const;

export default async function Minigame() {
  const [rounds, campaign] = await Promise.all([getRounds(), getCampaign()]);
  const publicCampaign = campaign && campaign.status !== "draft" ? campaign : undefined;
  const techHubHref = techHubUrl(publicCampaign?.participation_group_url ?? undefined) ?? techHubHome;
  const now = new Date();
  const closed = publicCampaign?.status === "closed";
  const phase = minigamePhase(rounds, closed, now);
  const active = phase.kind === "open" ? phase.round : undefined;
  const featured = phase.round ?? rounds.at(-1);
  const featuredWeek = featured?.pilot_week ?? 1;
  const schedule = [featuredWeek, ...pilotWeeks.filter(week => week !== featuredWeek)]
    .map(week => ({ week, round: rounds.find(item => item.pilot_week === week) }));
  return <div className="shell page minigame-page" id="lich">
    <MinigameStatus phase={phase} onMinigamePage />
    <header className="minigame-cover">
      <div>
        <h1>{publicCampaign?.title || defaultMinigameCopy.title}</h1>
        <p>{publicCampaign?.summary || defaultMinigameCopy.summary}</p>
        <p><strong>{minigameEligibility}</strong></p>
      </div>
      <nav className="minigame-quick-links" aria-label="Nội dung Minigame">
        {pageLinks.map(([href, title]) => <a href={href} key={href}>{title}<ArrowDownRight size={17} aria-hidden="true" /></a>)}
      </nav>
    </header>
    {active && <RecordView round={active.id} />}
    <section className="page-section schedule" aria-labelledby="lich-tuan">
      <div className="section-heading">
        <h2 id="lich-tuan">Lịch Minigame</h2>
        <p>Mỗi đợt có một game riêng và kéo dài từ 1 đến 2 tuần theo lịch BTC công bố.</p>
        {schedule.some(({ week, round }) => week !== 1 && !round) && <p>Thông tin các đợt tiếp theo sẽ hiện sau khi Đợt 1 kết thúc và BTC công bố lịch.</p>}
      </div>
      <div className="pilot-weeks">
        {schedule.map(({ week, round }) => {
          if (week !== 1 && !round) return <article id={`tuan-${week}`} key={week} className="pilot-week pilot-week-coming-soon">
            <h3>Đợt {week}</h3>
            <span className="status upcoming">Coming soon</span>
          </article>;
          const game = roundGameTitle(week, round?.name) || `Game Đợt ${week}`;
          const plan = resolveRoundPrizePlan(week, round?.prize_plan);
          const prizeTotal = roundPrizeTotal(week, plan);
          const status = closed ? "ended" : round ? roundStatus(round, now) : "upcoming";
          const topUrl = round && `/top-tuan?week=${roundTopKey(round)}`;
          return <article id={round?.id ?? `tuan-${week}`} key={week} className="pilot-week"
            aria-current={active?.pilot_week === week ? "true" : undefined}>
            <header className="round-overview">
              <h3>Đợt {week}</h3>
              {round ? <>
                <RoundBadge status={status} />
                <RoundDate round={round} />
              </> : <span className="status">Chờ công bố lịch</span>}
              {prizeTotal > 0 && <Gold amount={prizeTotal} />}
            </header>
            <div>
              {round?.goal && <p className="round-goal multiline">{round.goal}</p>}
              <div className="round-activities">
                <div>
                  <h4 className="round-activity-title">
                    {game === firstRoundGame && <Image src="/illustrations/minigame/lucky-draw.webp" alt="" width={40} height={40}
                      className="minigame-sticker" unoptimized />}
                    <span>{game}</span>
                  </h4>
                  {plan.game.length > 0 && <ul className="round-prize-list">
                    {plan.game.map((prize, index) => <li key={index}>
                      <strong>{prize.title}</strong>
                      <span>{prize.count} suất × {prize.gold} Gold</span>
                    </li>)}
                  </ul>}
                  {round?.announcement && <p className="multiline">{round.announcement}</p>}
                </div>
                {plan.top.count > 0 && <div>
                  <h4>Top đơn hợp lệ</h4>
                  <p className="round-allocation">{plan.top.count} suất × {plan.top.gold} Gold</p>
                  {round?.awards && <p className="multiline">{round.awards}</p>}
                  {topUrl && <Link href={topUrl} className="text-link">Xem bảng Top <ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>}
                </div>}
                {(plan.feedback.count > 0 || round?.survey_on_hub || round?.survey_url || round?.survey_results) && <div>
                  <h4>{plan.feedback.count > 0 ? "Góp ý hay" : "Khảo sát"}</h4>
                  {plan.feedback.count > 0 && <p className="round-allocation">{plan.feedback.count} suất × {plan.feedback.gold} Gold</p>}
                  {status === "ended" ? <p className="muted">Đã kết thúc nhận phản hồi.</p>
                    : round?.survey_on_hub ? status === "open"
                      ? <a href={`/khao-sat/${round.id}`} className="text-link">Mở khảo sát Đợt {week} <ArrowRight size={15} aria-hidden="true" /></a>
                      : <p className="muted">Khảo sát mở khi đợt bắt đầu.</p>
                    : round?.survey_url ? <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="text-link">Mở khảo sát Đợt {week} <ArrowRight size={15} aria-hidden="true" /></a>
                    : <p className="muted">Chờ công bố biểu mẫu.</p>}
                  {topUrl && round?.survey_results && <Link href={`${topUrl}#survey-results`} className="text-link">
                    Xem kết quả khảo sát<PendingNavigation />
                  </Link>}
                </div>}
              </div>
              {week === 1 && <div className="round-moments">
                <Image src="/illustrations/minigame/khoanh-khac.webp" alt="" width={42} height={42} className="minigame-sticker" unoptimized />
                <div>
                  <h4>Chia sẻ Khoảnh khắc</h4>
                  <p>Trong Đợt 1, mở TechHub, vào mục <strong>Cải tiến mỗi ngày</strong> và đăng câu chuyện Đi chung xe hoặc Giao hàng. Đính kèm <strong>ít nhất một ảnh trải nghiệm thật</strong>, gắn tag <strong>FoxEco</strong> và thêm <strong>#ISC</strong> ở cuối bài.</p>
                  <h5>Giải Khoảnh khắc · {momentPrizeBudget.toLocaleString("vi-VN")} Gold</h5>
                  <ul className="round-prize-list">
                    {momentPrizes.map(prize => <li key={prize.title}>
                      <strong>{prize.title}</strong>
                      <span>{prize.count} suất × {prize.gold} Gold</span>
                    </li>)}
                  </ul>
                  {status === "ended" ? <Link href="/khoanh-khac" className="text-link">Xem kết quả Khoảnh khắc <ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>
                    : <a href="#the-le-1" className="text-link">Xem thể lệ viết bài <ArrowRight size={15} aria-hidden="true" /></a>}
                </div>
              </div>}
            </div>
            <div className="round-rules-slot" id={week === featuredWeek ? "the-le" : undefined}>
              <MinigameRules week={week} rules={roundRules(week, round?.rules, publicCampaign?.shared_rules)}
                techHubHref={week === 1 ? techHubHref : undefined} />
            </div>
          </article>;
        })}
      </div>
    </section>

    <MinigamePrizes campaignFund={publicCampaign?.gold_budget ?? defaultCampaignPrizeFund}
      week={featuredWeek} plan={resolveRoundPrizePlan(featuredWeek, featured?.prize_plan)}
      roundHref={`#${featured?.id ?? `tuan-${featuredWeek}`}`} />
    <section className="page-section eligible-orders" aria-labelledby="don-hop-le">
      <div className="section-heading">
        <h2 id="don-hop-le">Cách xét Top đơn theo đợt</h2>
        <p>BTC cộng dồn số lượt trong cả đợt và chốt giải sau khi đợt kết thúc.</p>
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
