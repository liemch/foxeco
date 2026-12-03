import { randomUUID } from "node:crypto";
import Link from "next/link";
import { Plus } from "lucide-react";
import { releaseNoteAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { PendingNavigation } from "@/components/nav";
import { asLocalInput, formatDate } from "@/lib/config";
import { getReleaseNotes, releaseNoteAnchor, type ReleaseNote } from "@/lib/release-notes";

function ReleaseNoteForm({ note, saved }: { note?: ReleaseNote; saved: boolean }) {
  const status = note?.published_at ? "published" : "draft";
  return <ActionForm action={releaseNoteAction} className="surface admin-form">
    <h2 id="soan-release-note">{note ? "Chỉnh sửa bản phát hành" : "Thêm bản phát hành"}</h2>
    {saved && <p className="form-success" role="status">{note?.published_at ? "Đã lưu và công bố." : "Đã lưu bản nháp."}</p>}
    <input type="hidden" name="id" value={note?.id ?? randomUUID()} />
    <div className="form-grid">
      <label>Phiên bản<input name="version" required maxLength={40} placeholder="1.2.0" defaultValue={note?.version} /></label>
      <label>Ngày phát hành<input name="released_on" type="date" required max="9999-12-31"
        defaultValue={note?.released_on ?? asLocalInput(new Date()).slice(0, 10)} /></label>
    </div>
    <label>Tiêu đề<input name="title" required maxLength={120} defaultValue={note?.title} /></label>
    <label>Nội dung thay đổi<textarea name="body" rows={7} maxLength={10000} defaultValue={note?.body}
      placeholder="Ghi tính năng mới, cải tiến hoặc lỗi đã sửa. Mỗi thay đổi một dòng." /></label>
    <label>Link cập nhật ứng dụng <small>(tùy chọn)</small>
      <input name="app_url" type="url" maxLength={2048} defaultValue={note?.app_url ?? ""} placeholder="https://…" />
    </label>
    <label>Trạng thái<select name="status" defaultValue={status}>
      <option value="draft">Bản nháp</option>
      <option value="published">Công bố</option>
    </select></label>
    <Submit>Lưu bản phát hành</Submit>
  </ActionForm>;
}

export async function ReleaseNotesAdmin({ selected, saved }: { selected: string | string[] | undefined; saved: boolean }) {
  const notes = await getReleaseNotes(true);
  const note = notes.find(item => item.id === selected);
  return <div className="admin-stack">
    <section className="surface admin-section">
      <div className="release-heading">
        <h2>Release Notes</h2>
        <div className="actions">
          <Link href="/admin?tab=release-notes&ban=moi#soan-release-note" className="button primary">
            <Plus size={17} aria-hidden="true" /> Thêm phiên bản<PendingNavigation />
          </Link>
          <Link href="/release-notes" className="button outline">Xem trang công khai<PendingNavigation /></Link>
        </div>
      </div>
    </section>
    {(selected === "moi" || note) && <ReleaseNoteForm key={note?.id ?? "moi"} note={note} saved={saved && !!note} />}
    <section className="surface admin-section">
      <h2>Các phiên bản đã lưu</h2>
      {notes.length > 0 ? <ul className="release-admin-list">
        {notes.map(item => <li key={item.id}>
          <div>
            <strong>{item.version} · {item.title}</strong>
            <p className="muted">{formatDate(item.released_on)} · {item.published_at ? "Đã công bố" : "Bản nháp"}</p>
          </div>
          <div className="actions">
            <Link href={`/admin?tab=release-notes&ban=${item.id}#soan-release-note`} className="button outline"
              aria-label={`Sửa phiên bản ${item.version}`}>Sửa<PendingNavigation /></Link>
            {item.published_at && <Link href={`/release-notes#${releaseNoteAnchor(item.id)}`} className="button outline"
              aria-label={`Mở bản công khai ${item.version}`}>Mở bản công khai<PendingNavigation /></Link>}
          </div>
        </li>)}
      </ul> : <p className="muted">Chưa có phiên bản nào.</p>}
    </section>
  </div>;
}
