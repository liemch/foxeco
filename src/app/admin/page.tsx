import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ClipboardList, LayoutDashboard, LockKeyhole, LogOut, Settings2, Trophy } from "lucide-react";
import { adminAction, authAction, logout } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { PendingNavigation } from "@/components/nav";
import { CategoryBadge, Empty, Gold, PageHeading } from "@/components/ui";
import { getAdmin } from "@/lib/auth";
import { asLocalInput, currentWeek, dateAfter, formatDate, isDemo, statusLabels, validWeek, weekLabel } from "@/lib/config";
import { type Campaign, type Round, type Result, getAnalytics, getAdminPosts, getCampaign, getResults, getRounds } from "@/lib/content";
import { database } from "@/lib/db";
import { mediaUrl } from "@/lib/media";
import { getRank, rankWeeks } from "@/lib/rank";

export const metadata: Metadata = { title: "Quản trị BTC", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const tabs = [
  ["tong-quan", "Tổng quan", LayoutDashboard], ["lich", "Chiến dịch và lịch", CalendarDays],
  ["bai-du-thi", "Duyệt bài", ClipboardList], ["top", "Chốt Top", Trophy], ["giai", "Công bố giải", Settings2],
] as const;
const groups = ["pending", "approved", "rejected", "hidden"] as const;

function CampaignForm({ campaign }: { campaign: Campaign }) {
  return <ActionForm action={adminAction} className="surface admin-form">
    <h2>Cấu hình chiến dịch</h2>
    <input type="hidden" name="intent" value="campaign" />
    <div className="form-grid">
      <label>Tên chiến dịch<input required maxLength={100} name="title" defaultValue={campaign.title} /></label>
      <label>Quỹ Gold<input required type="number" min="0" max="999999999" name="budget" defaultValue={campaign.gold_budget} /></label>
    </div>
    <label>Mô tả<textarea name="summary" rows={2} maxLength={1000} defaultValue={campaign.summary} /></label>
    <div className="form-grid"><label>Hiển thị chiến dịch<select name="status" defaultValue={campaign.status}>
      <option value="draft">Nháp</option><option value="published">Công khai</option><option value="closed">Đã kết thúc</option>
    </select></label></div>
    <label className="check-label"><input type="checkbox" name="submissions" defaultChecked={campaign.submissions_enabled} /> Cho phép gửi và sửa bài trong đợt đang mở</label>
    <Submit>Lưu chiến dịch</Submit>
  </ActionForm>;
}

function RoundForm({ round }: { round?: Round }) {
  return <div className="admin-stack"><ActionForm action={adminAction} className="admin-form">
    <input type="hidden" name="intent" value="round" />
    {round && <input type="hidden" name="id" value={round.id} />}
    <div className="form-grid">
      <label>Tên đợt<input name="name" required maxLength={100} defaultValue={round?.name} /></label>
      <label>Ngân sách Gold<input name="budget" type="number" min="0" max="999999999" required defaultValue={round?.gold_budget ?? 0} /></label>
      <label>Mở nhận bài <small>(giờ Việt Nam)</small><input name="start" type="datetime-local" required defaultValue={round ? asLocalInput(round.starts_at) : undefined} /></label>
      <label>Đóng nhận bài <small>(giờ Việt Nam)</small><input name="end" type="datetime-local" required defaultValue={round ? asLocalInput(round.ends_at) : undefined} /></label>
    </div>
    <label>Mục tiêu<textarea name="goal" rows={2} maxLength={1000} defaultValue={round?.goal} /></label>
    <label>Thể lệ<textarea name="rules" rows={3} maxLength={4000} defaultValue={round?.rules} /></label>
    <label>Giải thưởng<textarea name="awards" rows={2} maxLength={2000} defaultValue={round?.awards} /></label>
    <label>Thông báo<textarea name="announcement" rows={2} maxLength={500} defaultValue={round?.announcement} /></label>
    <label>Link Microsoft Forms<input name="survey" type="url" maxLength={2048} placeholder="https://forms.office.com/…" defaultValue={round?.survey_url ?? ""} /></label>
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={!!round?.published_at} /> Công bố đợt thi</label>
    <Submit>{round ? "Lưu đợt" : "Tạo đợt"}</Submit>
  </ActionForm>
    {round && !round.published_at && <ActionForm action={adminAction}>
      <input type="hidden" name="intent" value="deleteRound" /><input type="hidden" name="id" value={round.id} />
      <Submit kind="danger" confirm="Xóa đợt nháp này?">Xóa đợt nháp</Submit>
    </ActionForm>}
  </div>;
}

function ResultForm({ rounds, result }: { rounds: Round[]; result?: Result }) {
  return <div className="admin-stack"><ActionForm action={adminAction} className="admin-form">
    <input type="hidden" name="intent" value="result" />
    {result && <input type="hidden" name="id" value={result.id} />}
    <label>Đợt thi<select name="roundId" required defaultValue={result?.round_id ?? rounds[0]?.id}>
      {rounds.filter(round => !result || round.id === result.round_id)
        .map(round => <option key={round.id} value={round.id}>{round.name} · {round.gold_budget.toLocaleString("vi-VN")} Gold</option>)}
    </select></label>
    <div className="form-grid">
      <label>Tên giải<input name="award" required maxLength={100} defaultValue={result?.award_label} /></label>
      <label>Người nhận<input name="winner" required maxLength={80} defaultValue={result?.display_name} /></label>
    </div>
    <label>Số Gold<input name="gold" type="number" min="0" max="999999999" required defaultValue={result?.gold_amount ?? 0} /></label>
    <label className="check-label"><input type="checkbox" name="verified" /> Đã đối soát người nhận giải</label>
    <label className="check-label"><input type="checkbox" name="published" defaultChecked={!!result?.published_at} /> Hiển thị kết quả công khai</label>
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
    result_published: "Công bố giải", result_draft_saved: "Lưu giải nháp", result_deleted: "Xóa giải nháp",
  };
  return <div className="admin-stack">
    <section className="surface admin-section"><h2>Thống kê theo đợt</h2>
      <p className="muted">Lượt xem và lượt bấm do Hub ghi nhận. Lấy phản hồi hợp lệ trong Forms và số liệu giao dịch từ nguồn FoxEco được phép.</p>
      <div className="table-scroll"><table><thead><tr><th>Đợt thi</th><th>Lượt xem Hub</th><th>Bài đã duyệt</th><th>Bài chờ duyệt</th><th>Lượt bấm khảo sát</th></tr></thead>
        <tbody>{stats.map(row => <tr key={row.id}><th>{row.name}</th><td>{row.views}</td><td>{row.approved}</td><td>{row.pending}</td><td>{row.survey_clicks}</td></tr>)}
          {!stats.length && <tr><td colSpan={5}>Chưa có đợt thi.</td></tr>}</tbody>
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
    <PageHeading title="Đăng nhập BTC" description="Dùng tài khoản đã được cấp để quản trị FoxEco Hub." />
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
  const rounds = tab === "lich" || tab === "giai" ? await getRounds(true) : [];
  const campaign = tab === "lich" ? await getCampaign() : undefined;
  const status = groups.find(item => item === params.status) ?? "pending";
  const page = typeof params.page === "string" && /^[1-9]\d{0,3}$/.test(params.page) ? Number(params.page) : 1;
  const moderation = tab === "bai-du-thi" ? await getAdminPosts(status, page) : null;
  const results = tab === "giai" ? await getResults(true) : [];
  const last = dateAfter(currentWeek(), -7);
  const parsedWeek = validWeek(typeof params.week === "string" ? params.week : undefined);
  const week = parsedWeek && parsedWeek <= last ? parsedWeek : last;
  const rank = tab === "top" ? await getRank(week) : null;
  const weeks = rank ? [...new Set([week, ...(await rankWeeks()).filter(day => day < currentWeek())])].sort().reverse() : [];

  return <div className="shell page admin">
    <PageHeading title="Quản trị FoxEco" description={isDemo() ? "Môi trường dữ liệu mẫu" : "Dành cho ban tổ chức"} action={
      <form action={logout}><button className="button outline" type="submit"><LogOut size={17} /> Đăng xuất</button></form>} />
    <nav className="admin-tabs" aria-label="Điều hướng quản trị">
      {tabs.map(([id, label, Icon]) => <Link href={`/admin?tab=${id}`} key={id} aria-current={id === tab ? "page" : undefined}><Icon size={17} /> {label}<PendingNavigation /></Link>)}
    </nav>

    {tab === "tong-quan" && <Dashboard />}
    {tab === "lich" && <div className="admin-stack">
      {campaign && <CampaignForm campaign={campaign} />}
      <details className="surface admin-section" open={rounds.length === 0}>
        <summary>Thêm đợt thi</summary><RoundForm /></details>
      {rounds.map(round => <details className="surface admin-section" key={round.id}>
        <summary>{round.name} <span className="status">{round.published_at ? "Đã công bố" : "Nháp"}</span></summary>
        <RoundForm round={round} />
      </details>)}
    </div>}

    {moderation && <>
      <nav className="chips" aria-label="Trạng thái bài dự thi">
        {groups.map(group => <Link key={group} href={`/admin?tab=bai-du-thi&status=${group}`} aria-current={group === status ? "page" : undefined}>{statusLabels[group]}</Link>)}
      </nav>
      {moderation.posts.length === 0 && <Empty icon={ClipboardList}>Chưa có bài ở trạng thái này.</Empty>}
      <div className="feed-grid">{moderation.posts.map(post => <article className="surface post-card" key={post.id}>
        <div className="post-top"><div><h2>{post.author_name}</h2><p className="muted">{post.round_name} · {formatDate(post.updated_at, true)}</p></div></div>
        <CategoryBadge category={post.category} /><p className="multiline">{post.body}</p>
        <div className="post-photos">{post.media_ids.map(id =>
          // eslint-disable-next-line @next/next/no-img-element
          <img key={id} src={mediaUrl(id, "admin")} alt="Ảnh cần duyệt" loading="lazy" />)}</div>
        <ActionForm action={adminAction} className="admin-form moderation-form" key={new Date(post.updated_at).toISOString()}>
          <input type="hidden" name="intent" value="moderate" /><input type="hidden" name="id" value={post.id} />
          <input type="hidden" name="version" value={new Date(post.updated_at).toISOString()} />
          <label>Ghi chú gửi người dự thi<textarea name="note" maxLength={600} rows={2} defaultValue={post.moderation_note ?? ""} /></label>
          <div className="actions">
            {post.status !== "approved" && <Submit name="decision" value="approved">Duyệt bài</Submit>}
            {post.status === "pending" && <Submit name="decision" value="rejected" kind="outline">Từ chối</Submit>}
            {post.status !== "hidden" && <Submit name="decision" value="hidden" kind="danger">Ẩn bài</Submit>}
          </div>
        </ActionForm>
      </article>)}</div>
      {(page > 1 || moderation.more) && <nav aria-label="Phân trang duyệt bài" className="pagination">
        {page > 1 && <Link className="button outline" href={`/admin?tab=bai-du-thi&status=${status}&page=${page - 1}`}>Trang trước</Link>}
        {moderation.more && <Link className="button outline" href={`/admin?tab=bai-du-thi&status=${status}&page=${page + 1}`}>Trang sau</Link>}
      </nav>}
    </>}

    {rank && <section className="surface admin-section">
      <h2>Chốt Top tuần đã kết thúc</h2>
      <form action="/admin" className="filter-bar">
        <input type="hidden" name="tab" value="top" />
        <label>Tuần<select name="week" defaultValue={week}>{weeks.map(day => <option value={day} key={day}>{weekLabel(day)} · {day.slice(0,4)}</option>)}</select></label>
        <button type="submit" className="button outline">Xem</button>
      </form>
      {rank.entries.length ? <ol className="admin-ranking">{rank.entries.map(entry => <li key={entry.id}><span>{entry.author_name ?? "Bài đã ẩn"}</span><strong>{entry.points} tim</strong></li>)}</ol> :
        <p className="muted">Tuần này chưa có bài đủ điều kiện.</p>}
      {rank.finalized ? <p className="form-success">Đã chốt lúc {formatDate(rank.finalized, true)}.</p> : <ActionForm action={adminAction}>
        <input type="hidden" name="intent" value="finalize" /><input type="hidden" name="week" value={week} />
        <Submit confirm="Xác nhận lưu bảng xếp hạng tuần này?">Chốt Top tuần</Submit>
      </ActionForm>}
    </section>}

    {tab === "giai" && <div className="admin-stack">
      {rounds.length ? <details className="surface admin-section" open={!results.length}><summary>Thêm giải</summary><ResultForm rounds={rounds} /></details> :
        <Empty icon={Trophy}>Tạo đợt thi trước khi nhập giải.</Empty>}
      {results.map(result => <details className="surface admin-section" key={result.id}>
        <summary>{result.award_label} · {result.display_name} <Gold amount={result.gold_amount} /><span className="status">{result.published_at ? "Công khai" : "Nháp"}</span></summary>
        <ResultForm rounds={rounds} result={result} />
      </details>)}
    </div>}
  </div>;
}
