"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const slideInterval = 6500;

export function HomeBannerCarousel({ children, announcement }: { children: ReactNode; announcement: ReactNode }) {
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const rotating = playing && !hovered && !reduceMotion;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActive(current => 1 - current);
    }, slideInterval);
    return () => window.clearInterval(timer);
  }, [rotating]);

  function selectSlide(index: number) {
    setPlaying(false);
    setActive(index);
  }

  return <section className="home-banner" aria-label="Banner trang chủ" aria-roledescription="trình chiếu"
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={event => { if (event.target.matches(":focus-visible")) setPlaying(false); }}>
    <div className="home-banner-slides" aria-live={rotating ? "off" : "polite"}>
      <div className="home-banner-slide" data-active={active === 0} inert={active !== 0} role="group" aria-label="Giới thiệu FoxEco">
        {children}
      </div>
      <div className="home-banner-slide" data-active={active === 1} inert={active !== 1} role="group" aria-label="Công bố kết quả Đợt 1">
        {announcement}
      </div>
    </div>
    <div className="home-banner-controls" aria-label="Điều khiển banner" role="group">
      <button type="button" aria-pressed={active === 0} onClick={() => selectSlide(0)}>Giới thiệu</button>
      <button type="button" aria-pressed={active === 1} onClick={() => selectSlide(1)}>Kết quả Đợt 1</button>
      {!reduceMotion && <button type="button" className="home-banner-rotation" onClick={() => setPlaying(value => !value)}
        aria-label={playing ? "Tạm dừng tự chuyển banner" : "Tự chuyển banner"}>
        {playing ? <Pause size={17} aria-hidden="true" /> : <Play size={17} aria-hidden="true" />}
      </button>}
    </div>
  </section>;
}
