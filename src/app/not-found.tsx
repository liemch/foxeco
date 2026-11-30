import Link from "next/link";

export default function NotFound() {
  return <div className="shell page narrow"><div className="surface empty">
    <h1>Không tìm thấy trang</h1><Link className="button primary" href="/">Về trang chủ</Link>
  </div></div>;
}
