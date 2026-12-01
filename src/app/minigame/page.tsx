import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, Camera, ClipboardList, Gamepad2, Trophy, UsersRound } from "lucide-react";
import { Gold, PageHeading, RoundBadge, RoundDate } from "@/components/ui";
import { PendingNavigation } from "@/components/nav";
import { RecordView } from "@/components/record-view";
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
    <PageHeading icon={CalendarDays} tone="sun" title={publicCampaign?.title || "Minigame FoxEco"}
      description={publicCampaign?.summary || "Ba tuần chia sẻ câu chuyện giao hàng, đi chung xe và góp ý chân thật về FoxEco."} />
    {active && <RecordView round={active.id} />}
    <section className="surface round-detail round-featured" aria-labelledby="the-le">
      <h2 id="the-le">Thể lệ chung cho cả 3 tuần</h2>
      <p className="multiline">{publicCampaign?.shared_rules || "Chia sẻ câu chuyện giao hàng hoặc đi chung xe cùng đồng nghiệp. Theo dõi hướng dẫn dự thi và tiêu chí nhận Gold do BTC công bố."}</p>
      {groupUrl && <div className="actions">
        <a className="button outline" href={groupUrl} target="_blank" rel="noopener noreferrer"><UsersRound size={17} aria-hidden="true" /> Xem nhóm trung tâm</a>
      </div>}
    </section>

    <section className="page-section" aria-labelledby="lich-tuan">
      <div className="section-heading"><h2 id="lich-tuan">Lịch 3 tuần</h2></div>
      <div className="pilot-weeks">
        {pilotWeeks.map(week => {
          const round = rounds.find(item => item.pilot_week === week);
          const activity = round?.announcement || (week === 1 ? "Kahoot · Cùng nhau hiểu về FoxEco" : "");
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
                <p>Góp ý chân thật về trải nghiệm của bạn để có cơ hội nhận Gold trong tuần.</p>
                {round?.survey_url ? <a href={`/khao-sat/${round.id}`} target="_blank" rel="noopener noreferrer" className="button outline">Mở khảo sát tuần {week}</a>
                  : <p className="muted">Chờ công bố biểu mẫu.</p>}
                {topUrl && round?.survey_results && <Link href={`${topUrl}#survey-results`} className="text-link">
                  Xem kết quả khảo sát<PendingNavigation />
                </Link>}
              </div>
            </div>
            <div className="week-item">
              <Gamepad2 size={19} aria-hidden="true" />
              <div>
                <h4>Minigame phụ</h4>
                {activity ? <p className="multiline">{activity}</p> : <p className="muted">Chưa có hoạt động được công bố.</p>}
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
          <h3>Top tuần và Khảo sát</h3><p>BTC công bố Top tuần và trao giải Top cùng giải khảo sát sau mỗi tuần.</p><PendingNavigation />
        </Link>
        <Link href="/khoanh-khac" className="join-tile">
          <span className="feature-icon"><Camera size={22} aria-hidden="true" /></span><ArrowRight className="join-arrow" size={20} aria-hidden="true" />
          <h3>Giải Khoảnh khắc</h3><p>Một bài công bố kết quả chung sau khi cả 3 tuần kết thúc.</p><PendingNavigation />
        </Link>
      </div>
    </section>
  </div>;
}
