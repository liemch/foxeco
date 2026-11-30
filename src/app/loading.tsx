import { LoaderCircle } from "lucide-react";

export default function Loading() {
  return <div className="shell page route-loading" role="status">
    <span className="navigation-progress" aria-hidden="true" />
    <span className="route-loading-label"><LoaderCircle className="spin" size={20} aria-hidden="true" /> Đang tải trang…</span>
  </div>;
}
