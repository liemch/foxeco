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
import { orderThresholds } from "@/lib/order-ranking";
import { roundTopKey } from "@/lib/top-periods";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

const pageLinks = [
  ["#lich-tuan", "Lịch Minigame"],
  ["#the-le", "Thể lệ"],
  ["#ket-qua", "Cơ cấu giải"],
  ["#don-hop-le", "Cách tính lượt hợp lệ"],
  ["#tim-hieu-foxeco", "Tìm hiểu FoxEco"],
] as const;

const orderChecks = [
  {
    title: "Giao hàng",
    text: "Đơn đã giao xong và FoxEco ghi nhận đủ các bước lấy hàng, giao hàng, hoàn thành. Ngày giao phải nằm trong khoảng ngày ghi trên tin.",
  },
  {
    title: "Đi chung xe",
    text: `Chuyến được tính khi đã đến nơi, kéo dài ít nhất ${orderThresholds.minRideMinutes} phút kể từ lúc bấm bắt đầu và kết thúc trước ${orderThresholds.rideEndTime} cùng ngày theo giờ Việt Nam.`,
  },
  {
    title: "Tính lượt vào đợt nào?",
    text: "Tính theo lúc đơn hoàn thành hoặc chuyến đến nơi, từ giờ mở đợt đến trước giờ kết thúc theo giờ Việt Nam. Tin đăng trước đợt vẫn được tính nếu giao dịch hoàn tất trong đợt.",
  },
  {
    title: "Ai được cộng lượt?",
    text: "Mỗi đơn hợp lệ cộng 1 lượt cho người mang hàng và 1 lượt cho người gửi. Mỗi chuyến hợp lệ cộng 1 lượt cho người chở và 1 lượt cho người đi nhờ. Cùng một giao dịch chỉ tính một lần.",
  },
  {
    title: "Thiếu GPS có được tính không?",
    text: "Đơn hoặc chuyến thiếu GPS vẫn được cộng lượt nếu đủ điều kiện.",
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
                  {week === 1 && <p><a href="#don-hop-le" className="text-link">Xem cách tính lượt hợp lệ</a></p>}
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
        <h2 id="don-hop-le">Cách tính lượt hợp lệ và xếp Top Đợt 1</h2>
        <p>BTC cộng dồn lượt Giao hàng và Đi chung xe hợp lệ trong Đợt 1 rồi chốt giải sau khi đợt kết thúc.</p>
      </div>
      <ol className="order-checks">
        {orderChecks.map(({ title, text }) => <li key={title}>
          <h3>{title}</h3><p>{text}</p>
        </li>)}
        <li>
          <h3>Bảng Top xếp theo thứ tự nào?</h3>
          <ol className="guide-steps">
            <li><strong>So tổng lượt hợp lệ.</strong> Ai nhiều lượt hơn xếp trước.</li>
            <li><strong>Nếu bằng tổng lượt,</strong> ai có nhiều lượt được GPS xác nhận hơn xếp trước.</li>
            <li><strong>Nếu vẫn bằng,</strong> ai hoàn tất lượt hợp lệ cuối cùng sớm hơn xếp trước.</li>
          </ol>
          <p>Ví dụ, An và Bình cùng có 3 lượt hợp lệ, mỗi người có 2 lượt được GPS xác nhận. An hoàn tất lượt thứ 3 lúc 8 giờ sáng, Bình lúc 9 giờ sáng cùng ngày. An xếp trước.</p>
          <p>Nếu bằng cả ba tiêu chí, bảng hiển thị theo tên. BTC bốc thăm nếu cần phân suất giải.</p>
        </li>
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
