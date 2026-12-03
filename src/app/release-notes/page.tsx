import type { Metadata } from "next";
import { ArrowUpRight, NotebookText } from "lucide-react";
import { Empty, PageHeading } from "@/components/ui";
import { formatDate } from "@/lib/config";
import { getReleaseNotes, releaseNoteAnchor } from "@/lib/release-notes";

export const metadata: Metadata = {
  title: "Release Notes",
  description: "Xem tính năng mới, cải tiến và lỗi đã sửa trong từng phiên bản ứng dụng FoxEco.",
};
export const dynamic = "force-dynamic";

export default async function ReleaseNotes() {
  const releases = await getReleaseNotes();
  return <div className="shell page narrow">
    <PageHeading title="Release Notes" description="Lịch sử cập nhật ứng dụng FoxEco." />
    {releases.length ? <div className="release-list">
      {releases.map(release => <article className="surface round-detail release-note" id={releaseNoteAnchor(release.id)} key={release.id}>
        <div className="release-meta">
          <span className="status">Phiên bản {release.version}</span>
          <time className="muted" dateTime={release.released_on}>{formatDate(release.released_on)}</time>
        </div>
        <h2>{release.title}</h2>
        <p className="multiline">{release.body}</p>
        {release.app_url && <a href={release.app_url} className="text-link" rel="noreferrer">
          Mở link cập nhật <ArrowUpRight size={16} aria-hidden="true" />
        </a>}
      </article>)}
    </div> : <Empty icon={NotebookText}>Chưa có bản phát hành được công bố.</Empty>}
  </div>;
}
