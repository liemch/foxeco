"use client";

import { useState } from "react";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PawPrint, PenLine, X } from "lucide-react";

const links = [
  ["/", "Trang chủ"], ["/minigame", "Minigame"], ["/khoanh-khac", "Khoảnh khắc"], ["/top-tuan", "Top tuần"],
] as const;

export function PendingNavigation() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden className="nav-pending" /> : null;
}

export function Brand() {
  return <Link href="/" className="brand" aria-label="FoxEco Hub, trang chủ">
    <span className="brand-mark"><PawPrint aria-hidden="true" size={21} strokeWidth={2.5} /></span>
    <span>FoxEco <span className="brand-accent">Hub</span></span>
    <PendingNavigation />
  </Link>;
}

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return <header className="site-header"><div className="shell header-inner">
    <Brand />
    <button className="mobile-toggle" type="button" aria-expanded={open} aria-controls="main-nav" aria-label={open ? "Đóng menu" : "Mở menu"} onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
    <nav id="main-nav" aria-label="Điều hướng chính" className={open ? "nav open" : "nav"}>
      {links.map(([href, label]) => {
        const active = href === "/" ? path === href : path.startsWith(href);
        return <Link href={href} key={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}>{label}<PendingNavigation /></Link>;
      })}
      <Link href="/khoanh-khac/moi" className="button primary mobile-cta" onClick={() => setOpen(false)}><PenLine size={17} /> Gửi bài dự thi<PendingNavigation /></Link>
    </nav>
    <Link href="/khoanh-khac/moi" className="button primary header-cta"><PenLine size={17} /> Gửi bài dự thi<PendingNavigation /></Link>
  </div></header>;
}
