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

    <section className="page-section surface round-detail" aria-labelledby="don-hop-le">
      <h2 id="don-hop-le">Cách xét Top đơn theo tuần</h2>
      <ol className="guide-steps">
        <li><strong>Đơn hợp lệ.</strong> Đơn Giao hàng thật trên FoxEco, có mã đơn và người tham gia đối soát được, ở trạng thái đã hoàn tất. BTC loại bản ghi trùng, đơn thử, đơn nháp và đơn đã hủy.</li>
        <li><strong>Tính theo tuần hoàn tất.</strong> Dùng thời điểm hoàn tất từ giờ mở đến trước giờ kết thúc của tuần thi theo giờ Việt Nam. Đơn tạo trước đó được tính vào tuần hoàn tất.</li>
        <li><strong>Tính cho cả hai bên.</strong> Người giúp và người được giúp trên đơn đều được cộng một đơn hợp lệ. BTC tổng hợp theo từng người, mỗi người được tính một lần cho mỗi mã đơn.</li>
        <li><strong>Xếp hạng theo số đơn hợp lệ.</strong> BTC xếp từ nhiều đến ít và trao tối đa {topPrize.count} suất, mỗi suất {topPrize.gold} Gold. Khi bằng số đơn, ưu tiên người đạt mốc đó sớm hơn. Nếu mốc bằng nhau, BTC bốc thăm giữa những người đồng hạng và lưu kết quả đối soát.</li>
      </ol>
      <p>BTC chốt số đơn sau mỗi tuần và công bố tên hiển thị, thứ hạng và số đơn hợp lệ.</p>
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
                <p>Trao cho tối đa {topPrize.count} người có nhiều đơn hợp lệ đã hoàn tất nhất trong tuần.</p>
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
