"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, Copy, ImagePlus, LoaderCircle, PenLine, ShieldCheck, X } from "lucide-react";
import { editEntry, loadEntry, sendEntry } from "@/app/actions";
import { categories, maxImageBytes, statusLabels } from "@/lib/config";

type Editable = NonNullable<Awaited<ReturnType<typeof loadEntry>>["post"]>;
type Photo = { id: string; url: string };
type LocalPhoto = { name: string; file: File; uploadId?: string; roundId?: string };
type Choice = { id: string; name: string };

export function EntryForm({ rounds, selected, post, photos = [], token, afterSave }: {
  rounds: Choice[]; selected?: string; post?: Editable; photos?: Photo[]; token?: string; afterSave?: () => Promise<void>;
}) {
  const [existing, setExisting] = useState(photos);
  const [files, setFiles] = useState<LocalPhoto[]>([]);
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [success, setSuccess] = useState("");
  const [copied, setCopied] = useState(false);
  const busy = useRef(false);

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = "";
    if (!chosen.length) return;
    if (existing.length + files.length + chosen.length > 3) return setError("Bạn có thể đính kèm tối đa 3 ảnh.");
    if (chosen.some(file => file.size > maxImageBytes || file.size === 0 ||
      !/\.(jpe?g|png|webp)$/i.test(file.name))) {
      return setError("Chọn ảnh JPEG, PNG hoặc WebP, tối đa 3 MB mỗi ảnh.");
    }
    setError("");
    setFiles([...files, ...chosen.map(file => ({ name: file.name, file }))]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setError("");
    const data = new FormData(event.currentTarget);
    const roundId = String(data.get("roundId") ?? "");
    const uploads = [...files];
    try {
      for (let index = 0; index < uploads.length; index += 1) {
        const photo = uploads[index];
        if (photo.uploadId && photo.roundId === roundId) continue;
        const fields = new FormData();
        fields.set("file", photo.file);
        fields.set("roundId", roundId);
        const response = await fetch("/api/khoanh-khac/anh", { method: "POST", body: fields });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.id) throw new Error(result?.error || "Tải ảnh chưa thành công.");
        uploads[index] = { ...photo, uploadId: result.id, roundId };
        setFiles([...uploads]);
      }
      for (const photo of existing) data.append("media", photo.id);
      for (const photo of uploads) if (photo.uploadId) data.append("media", photo.uploadId);
      if (post && token) {
        data.set("version", post.updated_at);
        const result = await editEntry(post.id, token, data);
        if (result.error) throw new Error(result.error);
        await afterSave?.();
      } else {
        const result = await sendEntry(data);
        if (!result.item) throw new Error(result.error);
        setSuccess(`/khoanh-khac/bai/${result.item.id}#${result.item.token}`);
      }
    } catch (issue) {
      const message = issue instanceof Error ? issue.message : "Chưa gửi được bài. Bạn có thể thử lại.";
      if (message.includes("Phiên tải ảnh đã hết hạn")) setFiles(uploads.map(({ name, file }) => ({ name, file })));
      setError(message);
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + success);
      setCopied(true);
    } catch {
      setError("Bạn có thể mở liên kết và sao chép địa chỉ từ thanh trình duyệt.");
    }
  }

  if (success) return <section className="surface entry-success" tabIndex={-1} ref={element => element?.focus()}>
    <span className="feature-icon"><CheckCircle2 /></span>
    <h2>Đã gửi bài dự thi</h2>
    <p>Bài đang chờ BTC duyệt. Hãy lưu liên kết riêng để xem trạng thái hoặc sửa bài trong thời gian nhận bài.</p>
    <div className="actions">
      <Link prefetch={false} href={success} className="button primary">Xem trạng thái bài</Link>
      <button type="button" className="button outline" onClick={copy}><Copy size={17} /> {copied ? "Đã sao chép" : "Sao chép liên kết"}</button>
    </div>
    <input className="private-link" aria-label="Liên kết quản lý riêng" readOnly value={window.location.origin + success} onFocus={event => event.target.select()} />
    {error && <p role="alert" className="form-error">{error}</p>}
  </section>;

  return <form className="surface entry-form" onSubmit={submit}>
    <fieldset disabled={working}>
      <div className="form-grid">
        <label>Tên hiển thị <span aria-hidden="true">*</span><input name="author" placeholder="Ví dụ Minh Anh" required maxLength={60} defaultValue={post?.author_name} /></label>
        <label>Đợt dự thi <span aria-hidden="true">*</span><select name="roundId" required defaultValue={post?.round_id ?? selected ?? rounds[0]?.id}>
          {rounds.map(round => <option key={round.id} value={round.id}>{round.name}</option>)}</select></label>
      </div>
      <label>Tính năng <span aria-hidden="true">*</span><select name="category" defaultValue={post?.category ?? ""} required>
        <option value="" disabled>Chọn tính năng đã trải nghiệm</option>
        {Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Câu chuyện của bạn <span aria-hidden="true">*</span><textarea name="body" rows={6} required minLength={10} maxLength={2000}
        placeholder="Kể lại một khoảnh khắc hoặc điều bạn học được khi dùng FoxEco…" defaultValue={post?.body} /></label>
      <div className="upload-box">
        <label className="upload-label"><ImagePlus size={24} /><strong>Thêm ảnh tùy chọn</strong>
          <span>JPEG, PNG hoặc WebP. Tối đa 3 ảnh, 3 MB mỗi ảnh.</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" multiple onChange={addFiles} />
        </label>
        {existing.length > 0 && <div className="thumbs">{existing.map(photo => <div key={photo.id}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="Ảnh đã đính kèm" />
          <button type="button" className="icon-button" aria-label="Gỡ ảnh đã đính kèm" onClick={() => setExisting(existing.filter(item => item.id !== photo.id))}><X size={16} /></button>
        </div>)}</div>}
        {files.map((photo, index) => <div className="file-row" key={index}><span>{photo.name}</span>
          <button type="button" className="icon-button" aria-label={`Gỡ ${photo.name}`} onClick={() => setFiles(files.filter((_, i) => i !== index))}><X size={17} /></button>
        </div>)}
      </div>
      <div className="notice"><ShieldCheck size={20} /><p>Tránh đưa số điện thoại, địa chỉ, mã đơn hoặc mã chuyến vào nội dung và ảnh.</p></div>
      <label className="check-label"><input type="checkbox" name="publicConsent" required /> Tôi đồng ý công khai tên hiển thị, nội dung và ảnh sau khi BTC duyệt.</label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="actions"><button type="submit" className="button primary">
        {working ? <LoaderCircle className="spin" size={18} /> : <PenLine size={18} />}
        {working ? "Đang lưu…" : post ? "Gửi lại để duyệt" : "Gửi bài dự thi"}
      </button></div>
    </fieldset>
  </form>;
}


export function EntryTracker({ id }: { id: string }) {
  const [token, setToken] = useState("");
  const [entry, setEntry] = useState<Awaited<ReturnType<typeof loadEntry>>>();
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    let active = true;
    const key = window.location.hash.slice(1);
    setToken(key);
    if (!key) setEntry({ error: "Mở đầy đủ liên kết riêng đã nhận khi gửi bài." });
    else void loadEntry(id, key).then(result => { if (active) setEntry(result); })
      .catch(() => { if (active) setEntry({ error: "Chưa tải được trạng thái bài. Hãy thử lại." }); });
    return () => { active = false; };
  }, [id]);
  if (!entry) return <div className="surface loading" role="status"><LoaderCircle className="spin" size={19} /> Đang tải trạng thái…</div>;
  if (!entry.post) return <div className="surface form-error" role="alert">{entry.error}</div>;
  const { post, photos, canEdit, round } = entry;
  return <>
    <article className="surface tracked-post">
      <div className="round-top"><span className={`status ${post.status}`}>{statusLabels[post.status]}</span>
        {canEdit && <button type="button" className="button outline" onClick={() => setEditing(!editing)}><PenLine size={16} /> {editing ? "Đóng phần sửa" : "Sửa bài"}</button>}
      </div>
      <h2>{post.author_name}</h2><p className="muted">{round} · {categories[post.category]}</p>
      <p className="multiline">{post.body}</p>
      {post.moderation_note && <div className="notice"><span><strong>Ghi chú của BTC</strong><br />{post.moderation_note}</span></div>}
      {!editing && <div className="post-photos">{photos.map(photo =>
        // eslint-disable-next-line @next/next/no-img-element
        <img key={photo.id} src={photo.url} alt="Ảnh đính kèm bài dự thi" loading="lazy" />)}</div>}
    </article>
    {editing && <EntryForm key={post.updated_at} rounds={[{ id: post.round_id, name: round }]} post={post}
      photos={photos} token={token} afterSave={async () => { setEditing(false); setEntry(await loadEntry(id, token)); }} />}
  </>;
}
