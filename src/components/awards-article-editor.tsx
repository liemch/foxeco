"use client";

import { useRef, useState } from "react";
import { AwardsArticleBody } from "./awards-article-body";

const articleFormats = [
  { label: "Tiêu đề mục", prefix: "## ", suffix: "", sample: "Tiêu đề mục" },
  { label: "In đậm", prefix: "**", suffix: "**", sample: "Nội dung in đậm" },
  { label: "Danh sách", prefix: "- ", suffix: "", sample: "Nội dung danh sách" },
] as const;

export function AwardsArticleEditor({ initialBody }: { initialBody: string }) {
  const [body, setBody] = useState(initialBody);
  const textarea = useRef<HTMLTextAreaElement>(null);

  function applyFormat({ prefix, suffix, sample }: typeof articleFormats[number]) {
    const input = textarea.current;
    if (!input) return;
    const { selectionStart, selectionEnd, maxLength } = input;
    const from = suffix || !selectionStart ? selectionStart : body.lastIndexOf("\n", selectionStart - 1) + 1;
    const nextBreak = body.indexOf("\n", selectionEnd > selectionStart ? selectionEnd - 1 : selectionEnd);
    const to = suffix ? selectionEnd : nextBreak < 0 ? body.length : nextBreak;
    const selection = body.slice(from, to);
    const formatted = selection ? selection.split("\n").map(line =>
      !line.trim() || line.startsWith(prefix) ? line : prefix + line + suffix).join("\n") : prefix + sample + suffix;
    const next = body.slice(0, from) + formatted + body.slice(to);
    if (next.length > maxLength) return;
    setBody(next);
    window.requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(from + (selection ? 0 : prefix.length), from + (selection ? formatted.length : prefix.length + sample.length));
    });
  }

  return <div className="awards-editor">
    <label htmlFor="awards-article-body">Nội dung bài viết</label>
    <div className="awards-editor-tools" role="group" aria-label="Định dạng bài viết">
      {articleFormats.map(format => <button key={format.label} type="button" className="button outline"
        onClick={() => applyFormat(format)}>{format.label}</button>)}
    </div>
    <textarea id="awards-article-body" ref={textarea} name="body" rows={10} maxLength={8000}
      value={body} onChange={event => setBody(event.target.value)} />
    <details className="awards-editor-preview">
      <summary>Xem trước bài công bố</summary>
      {body.trim() ? <AwardsArticleBody body={body} /> : <p className="muted">Nhập nội dung để xem trước.</p>}
    </details>
  </div>;
}
