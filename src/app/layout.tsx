import type { Metadata } from "next";
import Link from "next/link";
import { Brand, Header, PendingNavigation } from "@/components/nav";
import { siteName } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: `%s · ${siteName}`, default: `${siteName} · Đi chung xe và giao hàng cùng đồng nghiệp` },
  description: "Theo dõi minigame, Top tuần và kết quả Khoảnh khắc tại ISC. Tìm hiểu cách đồng nghiệp đi chung xe và giúp nhau giao hàng.",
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
        <Link href="/admin">Quản trị BTC<PendingNavigation /></Link>
      </nav>
    </div></footer>
  </body></html>;
}
