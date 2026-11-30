"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="shell page narrow"><div className="surface empty">
    <h1>Chưa tải được trang</h1><button className="button primary" onClick={reset}>Thử lại</button>
  </div></div>;
}
