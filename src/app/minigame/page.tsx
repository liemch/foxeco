import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Camera, ClipboardList, Gamepad2, Trophy, UsersRound } from "lucide-react";
import { Gold, PageHeading, RoundBadge, RoundDate } from "@/components/ui";
import { PendingNavigation } from "@/components/nav";
import { RecordView } from "@/components/record-view";
import { activityPrize, feedbackPrize, momentPrizeBudget, topPrize, totalPrizeBudget, totalPrizeCount, weekActivities, weeklyPrizeBudget } from "@/lib/campaign-awards";
import { defaultMinigameCopy } from "@/lib/campaign-copy";
import { getCampaign, getRounds, pilotWeeks, roundStatus } from "@/lib/content";
import { currentWeek, webUrl } from "@/lib/config";

export const metadata: Metadata = { title: "Minigame" };
export const dynamic = "force-dynamic";

export default async function Minigame() {
  const [rounds, campaign] = await Promise.all([getRounds(), getCampaign()]);
  const publicCampaign = campaign && campaign.status !== "draft" ? campaign : undefined;
  const groupUrl = webUrl(publicCampaign?.participation_group_url ?? undefined)?.href;
  const active = rounds.find(round => roundStatus(round) === "open");
  return <div className="shell page" id="lich">
    <PageHeading icon={CalendarDays} tone="sun" title={publicCampaign?.title || defaultMinigameCopy.title}
      description={publicCampaign?.summary || defaultMinigameCopy.summary} />
    {active && <RecordView round={active.id} />}
    <section className="surface round-detail round-featured" aria-labelledby="the-le">
      <h2 id="the-le">Thể lệ chung cho cả 3 tuần</h2>
      <p className="multiline">{publicCampaign?.shared_rules || defaultMinigameCopy.sharedRules}</p>
      {groupUrl ? <div className="actions">
        <a className="button outline" href={groupUrl} target="_blank" rel="noopener noreferrer"><UsersRound size={17} aria-hidden="true" /> Mở nhóm trung tâm</a>
      </div> : <p className="muted">BTC sẽ cập nhật link nhóm trung tâm tại đây.</p>}
    </section>

    <section className="page-section" aria-labelledby="lich-tuan">
      <div className="section-heading"><h2 id="lich-tuan">Lịch 3 tuần</h2></div>
      <div className="pilot-weeks">
        {pilotWeeks.map(week => {
          const round = rounds.find(item => item.pilot_week === week);
          const activity = weekActivities[week];
          const topUrl = round && `/top-tuan?week=${currentWeek(new Date(round.starts_at))}`;
          return <article id={round?.id ?? `tuan-${week}`} key={week} className="surface round-detail pilot-week">
            <div className="round-top">
              {round ? <RoundBadge round={round} /> : <span className="status">Chờ công bố lịch</span>}
              <Gold amount={weeklyPrizeBudget} />
            </div>
            <h3>Tuần {week}</h3>
            {round ? <RoundDate round={round} /> : <p className="muted">BTC sẽ cập nhật ngày bắt đầu và kết thúc.</p>}
            {round?.goal && <p className="multiline">{round.goal}</p>}
            <div className="week-item">
              <Trophy size={19} aria-hidden="true" />
              <div>
                <h4>Giải Top tuần</h4>
                <p><strong>{topPrize.count} suất × {topPrize.gold} Gold</strong></p>
                <p>Trao cho {topPrize.count} bài đứng đầu bảng Top do BTC chốt cho tuần này.</p>
                {round?.awards && <p className="multiline">{round.awards}</p>}
                {topUrl && <Link href={topUrl} className="text-link">Xem Top tuần {week}<ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>}
              </div>
            </div>
            <div className="week-item">
              <ClipboardList size={19} aria-hidden="true" />
              <div>
                <h4>Giải Góp ý hay</h4>
                <p><strong>{feedbackPrize.count} suất × {feedbackPrize.gold} Gold</strong></p>
                <p>BTC chọn góp ý chân thật, có tình huống cụ thể và nêu điều hữu ích hoặc điểm cần cải thiện.</p>
                {round?.survey_url ? <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="button outline">Góp ý tuần {week}</a>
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

    <section className="page-section" id="ket-qua" aria-labelledby="giai-thuong">
      <div className="section-heading"><h2 id="giai-thuong">Cơ cấu và lịch trao giải</h2>
        <p>{totalPrizeCount} suất giải với tổng quỹ {totalPrizeBudget.toLocaleString("vi-VN")} Gold.</p>
      </div>
      <div className="award-timing">
        <Link href="/top-tuan" className="join-tile">
          <span className="feature-icon"><Trophy size={22} aria-hidden="true" /></span><ArrowRight className="join-arrow" size={20} aria-hidden="true" />
          <h3>Giải hằng tuần</h3><p>Mỗi tuần có {weeklyPrizeBudget.toLocaleString("vi-VN")} Gold cho Top 5, Góp ý hay và hoạt động riêng. BTC trao giải sau khi tuần kết thúc.</p><PendingNavigation />
        </Link>
        <Link href="/khoanh-khac" className="join-tile">
          <span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowRight className="join-arrow" size={20} aria-hidden="true" />
          <h3>Giải Khoảnh khắc</h3><p>{momentPrizeBudget.toLocaleString("vi-VN")} Gold cho bài có lượt bình chọn cao nhất và 3 câu chuyện do BTC chọn. Công bố sau cả 3 tuần.</p><PendingNavigation />
        </Link>
      </div>
    </section>
  </div>;
}
