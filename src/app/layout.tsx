import type { Metadata } from "next";
import Link from "next/link";
import { Brand, Header, PendingNavigation } from "@/components/nav";
import "./globals.css";

export const metadata: Metadata = {
  title: { template: "%s · FoxEco Hub", default: "FoxEco Hub · Sân chơi FoxEco tại ISC" },
  description: "Xem lịch minigame, gửi bài dự thi và khám phá những khoảnh khắc Gửi Hàng, Đi Chung Xe cùng FoxEco.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>
    <a className="skip-link" href="#main">Đến nội dung chính</a>
    <Header />
    <main id="main">{children}</main>
    <footer className="site-footer"><div className="shell footer-inner">
      <Brand /><span>Sân chơi FoxEco tại ISC</span>
      <nav aria-label="Liên kết cuối trang">
        <Link href="/huong-dan">Hướng dẫn FoxPro<PendingNavigation /></Link>
        <Link href="/admin">Quản trị BTC<PendingNavigation /></Link>
      </nav>
    </div></footer>
  </body></html>;
}
