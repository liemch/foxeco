import type { Metadata } from "next";
import Link from "next/link";
import { Brand, Header, PendingNavigation } from "@/components/nav";
import { siteName } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: `%s · ${siteName}`, default: `${siteName} · Đi chung xe và giao hàng cùng đồng nghiệp` },
  description: "Kể chuyện đi chung xe, giúp đồng nghiệp giao hàng và góp ý cho FoxEco. Xem lịch minigame, Lucky Draw, Top theo đợt và khảo sát nhận Gold tại ISC.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>
    <a className="skip-link" href="#main">Đến nội dung chính</a>
    <Header />
    <main id="main">{children}</main>
    <footer className="site-footer"><div className="shell footer-inner">
      <Brand />
      <nav aria-label="Liên kết cuối trang">
        <Link href="/huong-dan">Tìm hiểu FoxEco<PendingNavigation /></Link>
        <Link href="/release-notes">Release Notes<PendingNavigation /></Link>
        <Link href="/admin">Quản trị BTC<PendingNavigation /></Link>
      </nav>
    </div></footer>
  </body></html>;
}
