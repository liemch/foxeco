"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import brandMark from "../../public/foxeco-mark.webp";
import { brandAccent, siteName } from "@/lib/brand";

const links = [
  ["/", "Trang chủ"], ["/minigame", "Minigame"], ["/top-tuan", "Top theo đợt"],
  ["/khoanh-khac", "Khoảnh khắc"], ["/huong-dan", "Tìm hiểu FoxEco"],
  ["/release-notes", "Release Notes"],
] as const;

export function PendingNavigation() {
  const { pending } = useLinkStatus();
  return pending ? <span hidden className="nav-pending" /> : null;
}

export function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return <Link href="/" className="brand" onClick={onNavigate} aria-label={`${siteName}, trang chủ`}>
    <Image src={brandMark} className="brand-mark" alt="" width={42} height={42} loading="eager" unoptimized />
    <span>FoxEco <span className="brand-accent">{brandAccent}</span></span>
    <PendingNavigation />
  </Link>;
}

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return <header className="site-header" onKeyDown={event => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      toggle.current?.focus();
    }
  }}><div className="shell header-inner">
    <Brand onNavigate={() => setOpen(false)} />
    <button ref={toggle} className="mobile-toggle" type="button" aria-expanded={open} aria-controls="main-nav" aria-label={open ? "Đóng menu" : "Mở menu"} onClick={() => setOpen(!open)}>
      {open ? <X /> : <Menu />}
    </button>
    <nav id="main-nav" aria-label="Điều hướng chính" className={open ? "nav open" : "nav"}>
      {links.map(([href, label]) => {
        const current = path === href ? "page" : path.startsWith(`${href}/`) ? "location" : undefined;
        return <Link href={href} key={href} onClick={() => setOpen(false)} aria-current={current}>{label}<PendingNavigation /></Link>;
      })}
    </nav>
  </div></header>;
}
