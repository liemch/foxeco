import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, Download, FileUp, Flag, LayoutDashboard, LockKeyhole, LogOut, NotebookText, Plus, Settings2, Trophy } from "lucide-react";
import { adminAction, authAction, logout } from "@/app/actions";
import { ReleaseNotesAdmin } from "./release-notes";
import { OrderTopAdmin } from "./order-top";
import { LuckyDrawGame } from "./lucky-draw";
import { ActionForm, Submit } from "@/components/action-form";
import { AwardsArticleEditor } from "@/components/awards-article-editor";
import { PendingNavigation } from "@/components/nav";
import { RoundPrizeFields } from "@/components/round-prize-fields";
import { SurveyEditor } from "@/components/survey-editor";
import { Empty, Gold, PageHeading } from "@/components/ui";
import { getAdmin } from "@/lib/auth";
import { siteName } from "@/lib/brand";
import { momentPrizeBudget, momentPrizes, resolveRoundPrizePlan, roundGameTitle, roundPrizeBudget } from "@/lib/campaign-awards";
import { defaultMinigameCopy, roundRules } from "@/lib/campaign-copy";
import { asLocalInput, formatDate, isDemo, validWeek } from "@/lib/config";
import { type Campaign, type PilotWeek, type Round, type Result, getAnalytics, getCampaign, getResults, getRounds, pilotWeeks } from "@/lib/content";
import { database } from "@/lib/db";
import { getLuckyDraw } from "@/lib/lucky-draw";
import { surveyResponseCounts } from "@/lib/survey";
import { defaultSurveyVersionId } from "@/lib/survey-questions";
import { surveyVersions, type SurveyVersion } from "@/lib/survey-templates";
import { topPeriods } from "@/lib/top-periods";
import { usesSampleTop } from "@/lib/forum";
import { getWeeklyTop, topWeeks } from "@/lib/weekly-top";

export const metadata: Metadata = { title: "Quản trị BTC", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const tabs = [
  ["tong-quan", "Tổng quan", LayoutDashboard], ["lich", "Chiến dịch và lịch", CalendarDays], ["khao-sat", "Khảo sát", ClipboardList],
  ["top", "Top theo đợt", Trophy], ["lucky-draw", "Lucky Draw", Flag], ["giai", "Công bố giải", Settings2],
  ["release-notes", "Release Notes", NotebookText],
] as const;

function CampaignForm({ campaign }: { campaign: Campaign }) {
  return <ActionForm action={adminAction} className="surface admin-form">
    <h2>Cấu hình chiến dịch</h2>
    <input type="hidden" name="intent" value="campaign" />
    <div className="form-grid">
      <label>Tên chiến dịch<input required maxLength={100} name="title" defaultValue={campaign.title} /></label>
      <label>Quỹ Gold<input required type="number" min="0" max="999999999" name="budget" defaultValue={campaign.gold_budget} /></label>
    </div>
    <label>Mô tả<textarea name="summary" rows={3} maxLength={1000} defaultValue={campaign.summary || defaultMinigameCopy.summary} /></label>
    <div className="form-grid"><label>Hiển thị chiến dịch<select name="status" defaultValue={campaign.status}>
      <option value="draft">Nháp</option><option value="published">Công khai</option><option value="closed">Đã kết thúc</option>
    </select></label></div>
    <label>Link tới mục Cải tiến mỗi ngày trên TechHub <small>(tùy chọn)</small>
      <input name="participation_group_url" type="url" maxLength={2048} defaultValue={campaign.participation_group_url ?? ""} />
      <small>Khi để trống, người tham gia mở trang chủ TechHub rồi vào mục Cải tiến mỗi ngày để đăng bài.</small>
    </label>
    <Submit>Lưu chiến dịch</Submit>
  </ActionForm>;
}

function RoundForm({ round, week, legacyRules, responseCount, surveys }: {
  round?: Round; week: PilotWeek; legacyRules?: string; responseCount: number; surveys: SurveyVersion[];
}) {
  const plan = resolveRoundPrizePlan(week, round?.prize_plan);
  const source = round?.survey_on_hub ? round.survey_version_id ?? defaultSurveyVersionId : "forms";
  return <div className="admin-stack"><ActionForm action={adminAction} className="admin-form">
    <input type="hidden" name="intent" value="round" />
    <input type="hidden" name="pilot_week" value={week} />
    {round && <input type="hidden" name="id" value={round.id} />}
    <label>Tên game<input name="name" required maxLength={100} defaultValue={roundGameTitle(week, round?.name)} /></label>
    <div className="form-grid">
      <label>Ngân sách Gold của đợt<input name="budget" type="number" min="0" max="999999999" required defaultValue={round?.gold_budget ?? roundPrizeBudget(plan)} /></label>
      <label>Bắt đầu <small>(giờ Việt Nam)</small><input name="start" type="datetime-local" required defaultValue={round ? asLocalInput(round.starts_at) : undefined} /></label>
      <label>Kết thúc <small>(giờ Việt Nam, tối đa 14 ngày)</small><input name="end" type="datetime-local" required defaultValue={round ? asLocalInput(round.ends_at) : undefined} /></label>
    </div>
    <label>Nội dung bổ sung trong đợt<textarea name="goal" rows={2} maxLength={1000} defaultValue={round?.goal} /></label>
    <label>Thể lệ Đợt {week}
      <textarea name="rules" rows={6} maxLength={4000} defaultValue={roundRules(week, round?.rules, legacyRules)} aria-describedby={`rules-format-${week}`} />
      <small id={`rules-format-${week}`}>Ghi cách tham gia và tiêu chí xét giải. Viết mỗi mục theo dạng “1. Tiêu đề” và chừa một dòng trống trước mục mới. Bắt đầu mỗi ý trong danh sách bằng “- ”.</small>
    </label>
    <RoundPrizeFields key={JSON.stringify(plan.game)} plan={plan} />
    <label>Chi tiết giải Top theo đợt
      <textarea name="awards" rows={3} maxLength={1500} placeholder="Điều kiện bổ sung hoặc lịch trao giải Top" defaultValue={round?.awards} />
    </label>
    <label>Thông báo hoặc kết quả game<textarea name="announcement" rows={3} maxLength={500}
      placeholder="Lịch chơi, lịch trao giải hoặc kết quả đã đối soát" defaultValue={round?.announcement} /></label>
    <label>Hình thức khảo sát
      <select name="survey_source" defaultValue={source}>
        <option value="forms">Microsoft Forms</option>
        <optgroup label="Bộ khảo sát trên FoxEco Hub">
          {source !== "forms" && !surveys.some(survey => survey.id === source) && <option value={source}>
            {round?.survey_title ?? "Trải nghiệm FoxEco"} · Bản {round?.survey_version ?? 1} đang dùng
          </option>}
          {surveys.map(survey => <option key={survey.id} value={survey.id}>{survey.title} · Bản {survey.version}</option>)}
        </optgroup>
      </select>
      <small>Khảo sát trên Hub mở theo giờ của đợt.</small>
    </label>
    <Link href="/admin?tab=khao-sat" className="text-link">Quản lý bộ khảo sát<PendingNavigation /></Link>
    <label>Link Microsoft Forms cho khảo sát
      <input name="survey" type="url" maxLength={2048} placeholder="https://forms.office.com/…" defaultValue={round?.survey_url ?? ""} />
      <small>Nếu chọn Microsoft Forms, để trống link để tắt khảo sát.</small>
    </label>
    <label>Kết quả khảo sát được công bố sau khi đợt kết thúc
      <textarea name="survey_results" rows={3} maxLength={2000} placeholder="Chỉ nhập tên hiển thị và số Gold đã đối soát" defaultValue={round?.survey_results} />
    </label>
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={!!round?.published_at} /> Công bố lịch và nội dung đợt</label>
    {week !== 1 && <p className="muted">Đợt này sẽ hiện trên web sau khi Đợt 1 kết thúc và BTC công bố đợt.</p>}
    <Submit>Lưu đợt {week}</Submit>
  </ActionForm>
    {round && (round.survey_on_hub || responseCount > 0) && <div className="actions">
      <a href={`/admin/khao-sat/${round.id}/export`} download className="button outline">
        <Download size={17} aria-hidden="true" /> Xuất Excel khảo sát
      </a>
      <span className="muted">{responseCount.toLocaleString("vi-VN")} phản hồi trên Hub</span>
    </div>}
    {round && !round.published_at && responseCount === 0 && <ActionForm action={adminAction}>
      <input type="hidden" name="intent" value="deleteRound" /><input type="hidden" name="id" value={round.id} />
      <Submit kind="danger" confirm="Xóa lịch đợt ở trạng thái nháp?">Xóa lịch nháp</Submit>
    </ActionForm>}
  </div>;
}

function SurveyLibrary({ surveys, selected, saved }: {
  surveys: SurveyVersion[]; selected: string | string[] | undefined; saved: boolean;
}) {
  const survey = surveys.find(item => item.template_id === selected);
  const creating = selected === "moi";
  return <div className="admin-stack">
    <section className="surface admin-section">
      <h2>Bộ khảo sát</h2>
      <p className="muted">Soạn bộ câu hỏi rồi chọn bộ đó trong mục Hình thức khảo sát của từng đợt.</p>
      <div className="actions">
        <Link href="/admin?tab=khao-sat&bo=moi" className="button primary">
          <Plus size={17} aria-hidden="true" /> Tạo bộ khảo sát<PendingNavigation />
        </Link>
        <Link href="/admin?tab=khao-sat&bo=moi#nhap-excel" className="button outline">
          <FileUp size={17} aria-hidden="true" /> Tạo từ Excel<PendingNavigation />
        </Link>
        <a href="/admin/khao-sat/mau-excel" download className="button outline">
          <Download size={17} aria-hidden="true" /> Tải file Excel mẫu
        </a>
      </div>
    </section>
    {(creating || survey) && <section className="surface admin-section" aria-labelledby="survey-editor-heading">
      <h2 id="survey-editor-heading">{creating ? "Tạo bộ khảo sát" : "Chỉnh sửa bộ khảo sát"}</h2>
      {survey && <p className="muted">Bản {survey.version}. Sau khi sửa, chọn bản mới trong lịch đợt để sử dụng.</p>}
      {saved && survey && <p className="form-success" role="status">Đã lưu bộ khảo sát.</p>}
      <SurveyEditor key={survey?.id ?? "moi"} draftId={creating ? randomUUID() : undefined} initial={survey ? {
        templateId: survey.template_id, versionId: survey.id, title: survey.title, questions: survey.questions,
      } : undefined} />
    </section>}
    {surveys.length > 0 && <section className="surface admin-section">
      <h2>Các bộ đã lưu</h2>
      <ul className="survey-library">
        {surveys.map(item => <li key={item.template_id}>
          <div><strong>{item.title}</strong><p className="muted">{item.questions.length} câu hỏi · Bản {item.version}</p></div>
          <div className="actions">
            <Link href={`/admin?tab=khao-sat&bo=${item.template_id}`} className="button outline"
              aria-label={`Sửa ${item.title}`}>Sửa bộ khảo sát<PendingNavigation /></Link>
            <a href={`/admin/khao-sat/bo/${item.template_id}/export`} download className="button outline"
              aria-label={`Xuất Excel ${item.title}`}><Download size={16} aria-hidden="true" /> Xuất Excel</a>
          </div>
        </li>)}
      </ul>
    </section>}
  </div>;
}

function AwardsArticleForm({ campaign }: { campaign: Campaign }) {
  return <ActionForm action={adminAction} className="admin-form">
    <input type="hidden" name="intent" value="awardsArticle" />
    <label>Tiêu đề<input name="title" required maxLength={150} defaultValue={campaign.awards_article_title} /></label>
    <AwardsArticleEditor initialBody={campaign.awards_article_body} />
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={!!campaign.awards_article_published_at} /> Công bố bài viết trên trang Khoảnh khắc và banner trang chủ</label>
    <Submit>Lưu bài viết</Submit>
  </ActionForm>;
}

function ResultForm({ rounds, result }: { rounds: Round[]; result?: Result }) {
  return <div className="admin-stack"><ActionForm action={adminAction} className="admin-form">
    <input type="hidden" name="intent" value="result" />
    {result && <input type="hidden" name="id" value={result.id} />}
    <label>Đợt đăng bài dự thi<select name="roundId" required defaultValue={result?.round_id ?? rounds[0]?.id}>
      {rounds.filter(round => !result || round.id === result.round_id)
        .map(round => <option key={round.id} value={round.id}>Đợt {round.pilot_week}</option>)}
    </select></label>
    <div className="form-grid">
      <label>Tên giải<input name="award" list="moment-award-labels" required maxLength={100} defaultValue={result?.award_label} /></label>
      <label>Người nhận<input name="winner" required maxLength={80} defaultValue={result?.display_name} /></label>
    </div>
    <label>Số Gold<input name="gold" type="number" min="0" max="999999999" required defaultValue={result?.gold_amount ?? 0} /></label>
    <label className="check-label"><input type="checkbox" name="verified" /> Đã đối soát người nhận giải</label>
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={!!result?.published_at} /> Đưa giải này vào bài công bố</label>
    <Submit>{result ? "Lưu giải" : "Thêm giải"}</Submit>
  </ActionForm>
    {result && !result.published_at && <ActionForm action={adminAction}>
      <input type="hidden" name="intent" value="deleteResult" /><input type="hidden" name="id" value={result.id} />
      <Submit kind="danger" confirm="Xóa giải nháp này?">Xóa giải nháp</Submit>
    </ActionForm>}
  </div>;
}

async function Dashboard() {
  const [stats, audit] = await Promise.all([getAnalytics(), database().query<{ id: string; action: string; created_at: Date }>(
    "select id::text,action,created_at from foxeco.moderation_audit order by id desc limit 20")]);
  const labels: Record<string, string> = {
    campaign_saved: "Lưu chiến dịch", round_updated: "Sửa đợt", round_created: "Tạo đợt", round_deleted: "Xóa đợt nháp",
    post_approved: "Duyệt bài", post_rejected: "Từ chối bài", post_hidden: "Ẩn bài",
    awards_article_published: "Công bố bài viết Khoảnh khắc", awards_article_draft_saved: "Lưu bài viết Khoảnh khắc",
    result_published: "Công bố giải", result_draft_saved: "Lưu giải nháp", result_deleted: "Xóa giải nháp",
    survey_template_created: "Tạo bộ khảo sát", survey_template_updated: "Cập nhật bộ khảo sát",
    release_note_draft_saved: "Lưu nháp Release Notes", release_note_published: "Công bố Release Notes",
  };
  return <div className="admin-stack">
    <section className="surface admin-section"><h2>Thống kê theo đợt</h2>
      <p className="muted">Đối chiếu số liệu website với phản hồi hợp lệ trong Forms và báo cáo giao dịch từ nguồn FoxEco được phép.</p>
      <div className="table-scroll"><table><thead><tr><th>Đợt thi</th><th>Lượt xem thể lệ</th><th>Lượt bấm khảo sát</th></tr></thead>
        <tbody>{stats.map(row => <tr key={row.id}><th>{row.name}</th><td>{row.views}</td><td>{row.survey_clicks}</td></tr>)}
          {!stats.length && <tr><td colSpan={3}>Chưa có đợt thi.</td></tr>}</tbody>
      </table></div>
    </section>
    <section className="surface admin-section"><h2>Hoạt động BTC gần đây</h2>
      {audit.length ? <ul className="audit-list">{audit.map(row => <li key={row.id}><span>{labels[row.action] ?? row.action}</span><time>{formatDate(row.created_at, true)}</time></li>)}</ul> :
        <p className="muted">Chưa có thao tác được ghi nhận.</p>}
    </section>
  </div>;
}

export default async function Admin({ searchParams }: PageProps<"/admin">) {
  const actor = await getAdmin();
  if (!actor) return <div className="shell page login">
    <PageHeading title="Đăng nhập BTC" description={`Dùng tài khoản đã được cấp để quản trị ${siteName}.`} />
    <ActionForm action={authAction} className="surface admin-form login-form">
      <span className="feature-icon"><LockKeyhole size={24} /></span>
      <label>Email<input type="email" name="email" required autoComplete="username" maxLength={254} /></label>
      <label>Mật khẩu<input type="password" name="password" required autoComplete="current-password" maxLength={256} /></label>
      {isDemo() && <p className="muted">Dữ liệu mẫu. Tài khoản thử là btc@example.test.</p>}
      <Submit>Đăng nhập</Submit>
    </ActionForm>
  </div>;

  const params = await searchParams;
  const tab = tabs.find(([item]) => item === params.tab)?.[0] ?? "tong-quan";
  const [rounds, surveyStats, surveys] = await Promise.all([
    tab === "lich" || tab === "giai" || tab === "top" ? getRounds(true) : [],
    tab === "lich" ? surveyResponseCounts() : [],
    tab === "lich" || tab === "khao-sat" ? surveyVersions() : [],
  ]);
  const surveyCounts = new Map(surveyStats.map(row => [row.round_id, row.total]));
  const pilotRounds = rounds.filter(round => round.pilot_week !== null);
  const momentsRound = pilotRounds.find(round => round.pilot_week === 1);
  const campaign = tab === "lich" || tab === "giai" ? await getCampaign() : undefined;
  const results = tab === "giai" ? (await getResults(true)).filter(result => pilotRounds.some(round => round.id === result.round_id)) : [];
  const saved = tab === "top" ? await topWeeks(true) : [];
  const chosen = validWeek(typeof params.week === "string" ? params.week : undefined);
  const { key, options } = topPeriods(rounds, saved, chosen);
  const rank = tab === "top" && key ? await getWeeklyTop(key, true) : null;

  return <div className={tab === "lucky-draw" ? "shell page admin admin-lucky-draw" : "shell page admin"}>
    <PageHeading title="Quản trị FoxEco" description={isDemo() ? "Môi trường dữ liệu mẫu" : "Dành cho ban tổ chức"} action={
      <form action={logout}><button className="button outline" type="submit"><LogOut size={17} /> Đăng xuất</button></form>} />
    <nav className="admin-tabs" aria-label="Điều hướng quản trị">
      {tabs.map(([id, label, Icon]) => <Link href={`/admin?tab=${id}`} key={id} aria-current={id === tab ? "page" : undefined}><Icon size={17} /> {label}<PendingNavigation /></Link>)}
    </nav>

    {tab === "tong-quan" && <Dashboard />}
    {tab === "khao-sat" && <SurveyLibrary surveys={surveys} selected={params.bo} saved={params["da-luu"] === "1"} />}
    {tab === "lucky-draw" && <LuckyDrawGame initialDraw={await getLuckyDraw(actor)} />}
    {tab === "release-notes" && <ReleaseNotesAdmin selected={params.ban} saved={params["da-luu"] === "1"} />}
    {tab === "lich" && <div className="admin-stack">
      {campaign && <CampaignForm campaign={campaign} />}
      {pilotWeeks.map(week => {
        const round = pilotRounds.find(item => item.pilot_week === week);
        const game = roundGameTitle(week, round?.name);
        return <details className="surface admin-section" key={week}>
          <summary>Đợt {week}{game && ` · ${game}`} <span className="status">{round?.published_at ? "Đã công bố" : round ? "Nháp" : "Chưa có lịch"}</span></summary>
          <RoundForm round={round} week={week} legacyRules={campaign?.shared_rules} surveys={surveys}
            responseCount={round ? surveyCounts.get(round.id) ?? 0 : 0} />
        </details>;
      })}
      {rounds.length > pilotRounds.length && <details className="surface admin-section">
        <summary>Lịch trước đây</summary>
        <ul className="audit-list">{rounds.filter(round => round.pilot_week === null).map(round =>
          <li key={round.id}><span>{round.name}</span><time>{formatDate(round.starts_at)} – {formatDate(round.ends_at)}</time></li>
        )}</ul>
      </details>}
    </div>}

    {tab === "top" && <div className="admin-stack">
      <OrderTopAdmin round={momentsRound} />
      <section className="surface admin-section">
        <h2>Đồng bộ Top từ Google Sheets</h2>
        <p className="muted">{usesSampleTop()
          ? "Nguồn đồng bộ đang dùng dữ liệu mẫu."
          : "Website công bố các dòng được đánh dấu TRUE trong cột published của Google Sheets."}</p>
        <p className="muted">Đối soát cả đơn Giao hàng đã giao xong và chuyến Đi chung xe đã đến nơi cho người giúp lẫn người được giúp. BTC có thể cập nhật và đồng bộ số lượt cộng dồn của cùng một đợt mỗi ngày. Nhập kết quả khảo sát tại mục Chiến dịch và lịch.</p>
        <ActionForm action={adminAction}>
          <input type="hidden" name="intent" value="syncTop" />
          <Submit>Đồng bộ Top theo đợt</Submit>
        </ActionForm>
      </section>
      <section className="surface admin-section">
        <h2>Lịch sử công bố từ Google Sheets</h2>
        {key && <form action="/admin" className="filter-bar">
          <input type="hidden" name="tab" value="top" />
          <label>Đợt<select key={key} name="week" defaultValue={key}>{options.map(({ value, label }) =>
            <option value={value} key={value}>{label}</option>
          )}</select></label>
          <button type="submit" className="button outline">Xem</button>
        </form>}
        {rank && key ? <>
          <p className="muted">Cập nhật {formatDate(rank.updated_at, true)}{rank.withdrawn_at ? ` · Đã gỡ ${formatDate(rank.withdrawn_at, true)}` : ""}</p>
          <ol className="admin-ranking">{rank.entries.map(entry => <li key={entry.rank}>
            <span>{entry.rank}. {entry.valid_orders != null ? entry.display_name : `${entry.title} · ${entry.display_name}`}</span>
            {entry.valid_orders != null ? <strong>{entry.valid_orders.toLocaleString("vi-VN")} lượt</strong>
              : entry.score != null && <strong>{entry.score.toLocaleString("vi-VN")} điểm</strong>}
          </li>)}</ol>
          <ActionForm action={adminAction} key={key + String(rank.withdrawn_at)}>
            <input type="hidden" name="intent" value={rank.withdrawn_at ? "restoreTop" : "withdrawTop"} />
            <input type="hidden" name="week" value={key} />
            {rank.withdrawn_at
              ? <Submit kind="outline" confirm="Đồng bộ và công bố lại bảng Top đợt này?">Công bố lại bảng Top</Submit>
              : <Submit kind="danger" confirm="Gỡ Top của đợt này khỏi trang công khai?">Gỡ bảng Top</Submit>}
          </ActionForm>
        </> : <p className="muted">BTC chưa công bố Top theo đợt</p>}
      </section>
    </div>}

    {tab === "giai" && <div className="admin-stack">
      <datalist id="moment-award-labels">{momentPrizes.map(prize => <option key={prize.title} value={prize.title}>{prize.gold} Gold</option>)}</datalist>
      {campaign && <section className="surface admin-section">
        <h2>Bài công bố giải thưởng Khoảnh khắc</h2>
        <p className="muted">Quỹ Khoảnh khắc {momentPrizeBudget.toLocaleString("vi-VN")} Gold. Công bố cùng kết quả Đợt 1.</p>
        <ul className="prize-breakdown">
          {momentPrizes.map(prize => <li key={prize.title}>
            <span>{prize.title}</span>
            <strong>{prize.count} suất × {prize.gold} Gold</strong>
          </li>)}
        </ul>
        <AwardsArticleForm campaign={campaign} />
      </section>}
      {momentsRound ? <details className="surface admin-section" open={!results.length}><summary>Thêm giải Khoảnh khắc</summary><ResultForm rounds={[momentsRound]} /></details> :
        <Empty icon={Trophy}>Tạo lịch Đợt 1 trước khi nhập giải Khoảnh khắc.</Empty>}
      {results.map(result => <details className="surface admin-section" key={result.id}>
        <summary>{result.award_label} · {result.display_name} <Gold amount={result.gold_amount} /><span className="status">{result.published_at ? "Đưa vào bài" : "Nháp"}</span></summary>
        <ResultForm rounds={pilotRounds} result={result} />
      </details>)}
    </div>}
  </div>;
}
