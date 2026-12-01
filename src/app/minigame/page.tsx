import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Camera, ClipboardList, Gamepad2, Trophy, UsersRound } from "lucide-react";
import { Gold, PageHeading, RoundBadge, RoundDate } from "@/components/ui";
import { PendingNavigation } from "@/components/nav";
import { RecordView } from "@/components/record-view";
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
          const activity = round?.announcement;
          const showKahoot = week === 1 && !activity;
          const topUrl = round && `/top-tuan?week=${currentWeek(new Date(round.starts_at))}`;
          return <article id={round?.id ?? `tuan-${week}`} key={week} className="surface round-detail pilot-week">
            <div className="round-top">
              {round ? <RoundBadge round={round} /> : <span className="status">Chờ công bố lịch</span>}
              {!!round?.gold_budget && <Gold amount={round.gold_budget} />}
            </div>
            <h3>Tuần {week}</h3>
            {round ? <RoundDate round={round} /> : <p className="muted">BTC sẽ cập nhật ngày bắt đầu và kết thúc.</p>}
            {round?.goal && <p className="multiline">{round.goal}</p>}
            <div className="week-item">
              <Trophy size={19} aria-hidden="true" />
              <div>
                <h4>Giải Top tuần</h4>
                <p>Trao giải sau khi tuần này kết thúc.</p>
                {round?.awards ? <p className="multiline">{round.awards}</p> : <p className="muted">BTC sẽ cập nhật cơ cấu giải.</p>}
                {topUrl && <Link href={topUrl} className="text-link">Xem Top tuần {week}<ArrowRight size={15} aria-hidden="true" /><PendingNavigation /></Link>}
              </div>
            </div>
            <div className="week-item">
              <ClipboardList size={19} aria-hidden="true" />
              <div>
                <h4>Khảo sát nhận Gold</h4>
                <p>Chỗ nào dễ dùng, chỗ nào còn vướng? Góp ý thật lòng để có cơ hội nhận Gold tuần này.</p>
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
                <h4>{showKahoot ? "Kahoot · Cùng nhau hiểu về FoxEco" : "Minigame phụ"}</h4>
                {activity ? <p className="multiline">{activity}</p> : showKahoot
                  ? <p>Cùng đồng nghiệp trả lời nhanh các câu hỏi về Giao hàng và Đi chung xe. BTC sẽ cập nhật giờ chơi tại đây.</p>
                  : <p className="muted">BTC sẽ cập nhật tại đây khi có hoạt động.</p>}
              </div>
            </div>
          </article>;
        })}
      </div>
    </section>

    <section className="page-section" id="ket-qua" aria-labelledby="giai-thuong">
      <div className="section-heading"><h2 id="giai-thuong">Lịch trao giải</h2></div>
      <div className="award-timing">
        <Link href="/top-tuan" className="join-tile">
          <span className="feature-icon"><Trophy size={22} aria-hidden="true" /></span><ArrowRight className="join-arrow" size={20} aria-hidden="true" />
          <h3>Top tuần và giải khảo sát</h3><p>Sau mỗi tuần, BTC công bố bài nổi bật và người nhận Gold từ khảo sát.</p><PendingNavigation />
        </Link>
        <Link href="/khoanh-khac" className="join-tile">
          <span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowRight className="join-arrow" size={20} aria-hidden="true" />
          <h3>Giải Khoảnh khắc</h3><p>Một bài công bố kết quả chung sau khi cả 3 tuần kết thúc.</p><PendingNavigation />
        </Link>
      </div>
    </section>
  </div>;
}
