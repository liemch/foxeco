"use client";

import { useState } from "react";
import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Menu, X } from "lucide-react";
import brandMark from "../../public/foxeco-mark.webp";
import { brandAccent, siteName } from "@/lib/brand";

const links = [
  ["/", "Trang chủ"], ["/minigame", "Minigame"], ["/khoanh-khac", "Khoảnh khắc"], ["/top-tuan", "Top theo đợt"],
] as const;

export function PendingNavigation() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden className="nav-pending" /> : null;
}

export function Brand() {
  return <Link href="/" className="brand" aria-label={`${siteName}, trang chủ`}>
    <Image src={brandMark} className="brand-mark" alt="" width={42} height={42} loading="eager" unoptimized />
    <span>FoxEco <span className="brand-accent">{brandAccent}</span></span>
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
      <Link href="/huong-dan" className="button primary mobile-cta" onClick={() => setOpen(false)} aria-current={path === "/huong-dan" ? "page" : undefined}><BookOpen size={17} aria-hidden="true" /> Tìm hiểu FoxEco<PendingNavigation /></Link>
    </nav>
    <Link href="/huong-dan" className="button primary header-cta" aria-current={path === "/huong-dan" ? "page" : undefined}><BookOpen size={17} aria-hidden="true" /> Tìm hiểu FoxEco<PendingNavigation /></Link>
  </div></header>;
}
