"use client";

import Image from "next/image";
import { Flag, Maximize, Minimize, Play, RotateCcw, Trophy } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { luckyDrawAction } from "@/app/actions";
import type { LuckyDraw } from "@/lib/lucky-draw";
import styles from "./lucky-draw.module.css";

const raceMs = 7000;
const racerImage = "/illustrations/minigame/cao-dua-xe.webp";
const teamColors = ["#f8b14d", "#a8ddad", "#a6c8ff", "#ffb1a1", "#ddbcf4", "#fcdf74"];

type ActiveRace = { result: LuckyDraw; winner: number; paces: Record<number, string[]> };

export function LuckyDrawGame({ initialDraw }: { initialDraw: LuckyDraw | null }) {
  const [draw, setDraw] = useState(initialDraw);
  const [editing, setEditing] = useState(!initialDraw);
  const [names, setNames] = useState("");
  const [pending, setPending] = useState(false);
  const [race, setRace] = useState<ActiveRace | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const stage = useRef<HTMLElement>(null);
  const track = useRef<HTMLOListElement>(null);

  const won = new Set(draw?.winners);
  const remaining = (draw?.names ?? []).map((name, index) => ({ name, index })).filter(({ index }) => !won.has(index));
  const turn = draw?.winners.length ?? 0;
  const latest = draw?.winners.at(-1);
  const winnerName = latest === undefined ? null : draw?.names[latest];
  const busy = pending || race !== null;

  useEffect(() => {
    if (!race) return;
    const area = track.current;
    area?.scrollTo({ top: 0 });
    const focus = window.setTimeout(() => {
      const leader = area?.querySelector<HTMLElement>(`[data-racer="${race.winner}"]`);
      if (leader && area) area.scrollTo({ top: leader.offsetTop - area.clientHeight / 2, behavior: "smooth" });
    }, raceMs - 1750);
    const finish = window.setTimeout(() => {
      area?.scrollTo({ top: 0 });
      setDraw(race.result);
      setRace(null);
    }, raceMs);
    return () => {
      window.clearTimeout(focus);
      window.clearTimeout(finish);
    };
  }, [race]);

  useEffect(() => {
    if (!expanded) return;
    function fullscreenChanged() {
      if (document.fullscreenElement !== stage.current) setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }
    document.addEventListener("fullscreenchange", fullscreenChanged);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", fullscreenChanged);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded]);

  async function toggleFullscreen() {
    if (expanded) {
      if (document.fullscreenElement === stage.current) await document.exitFullscreen().catch(() => {});
      setExpanded(false);
      return;
    }
    setExpanded(true);
    await stage.current?.requestFullscreen?.().catch(() => {});
  }

  async function setup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (draw && !window.confirm("Dùng danh sách mới và kết thúc phiên quay hiện tại?")) return;
    setError("");
    setPending(true);
    try {
      const result = await luckyDrawAction("setup", draw ? { id: draw.id, turn } : null, names);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setDraw(result.draw);
      setEditing(false);
    } catch {
      setError("Kết nối bị gián đoạn. Tải lại trang để kiểm tra phiên quay.");
    } finally {
      setPending(false);
    }
  }

  async function startRace() {
    if (busy || !draw || !remaining.length) return;
    setError("");
    setPending(true);
    try {
      const response = await luckyDrawAction("race", { id: draw.id, turn });
      if ("error" in response) {
        setError(response.error);
        return;
      }
      const result = response.draw;
      const winner = result.winners[turn];
      if (result.winners.length !== turn + 1 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setDraw(result);
        return;
      }
      const paces = Object.fromEntries(remaining.map(({ index }) => [
        index, [[12, 14], [35, 17], [57, 16], [79, 12]].map(([base, range]) => `${base + Math.random() * range}%`),
      ]));
      setRace({ result, winner, paces });
    } catch {
      setError("Kết nối bị gián đoạn. Bấm quay lại để lấy kết quả của lượt này.");
    } finally {
      setPending(false);
    }
  }

  return <section className={styles.game} aria-labelledby="lucky-draw-heading">
    <header className={styles.masthead}>
      <div>
        <p className={styles.eyebrow}><Flag size={17} aria-hidden="true" /> Lucky Draw</p>
        <h2 id="lucky-draw-heading">Cáo về đích</h2>
        <p>Mỗi lượt đua chọn ngẫu nhiên một người thắng.</p>
      </div>
      <Image src={racerImage} alt="" className={styles.mastheadFox} width={310} height={281} priority />
    </header>

    <div className={styles.layout}>
      <section ref={stage} className={`${styles.stage} ${expanded ? styles.expanded : ""}`} aria-labelledby="lucky-track-heading">
        <div className={styles.stageHead}>
          <div>
            <h3 id="lucky-track-heading">Đường đua</h3>
            <p>{remaining.length} tay đua còn lại</p>
          </div>
          <button type="button" className={styles.screenButton} onClick={toggleFullscreen} aria-label={expanded ? "Thoát toàn màn hình" : "Mở toàn màn hình"} title={expanded ? "Thoát toàn màn hình" : "Mở toàn màn hình"}>
            {expanded ? <Minimize size={20} aria-hidden="true" /> : <Maximize size={20} aria-hidden="true" />}
          </button>
        </div>

        <div className={styles.raceway}>
          <div className={styles.trackHeader} aria-hidden="true">
            <span>Tay đua</span><div><span>Xuất phát</span><span>Về đích <Flag size={15} /></span></div>
          </div>
          {remaining.length ? <ol ref={track} className={styles.lanes} tabIndex={0} aria-label="Các tay đua còn lại">
            {remaining.map(({ name, index }) => {
              const pace = race?.paces[index];
              const style = {
                "--team-color": teamColors[index % teamColors.length],
                "--race-duration": `${raceMs}ms`,
                "--pace-one": pace?.[0], "--pace-two": pace?.[1], "--pace-three": pace?.[2], "--pace-four": pace?.[3],
                "--finish": race?.winner === index ? "calc(100% + 14px)" : `${91 + index % 6 / 2}%`,
              } as CSSProperties;
              return <li key={index} data-racer={index} className={styles.lane} style={style}>
                <div className={styles.racerName}>
                  <span className={styles.number} aria-hidden="true">{index + 1}</span>
                  <span title={name}>{name}</span>
                </div>
                <div className={styles.road} aria-hidden="true">
                  <div className={styles.runway}>
                    <div className={`${styles.rider} ${race ? styles.racing : ""}`}>
                      <Image src={racerImage} alt="" width={75} height={68} unoptimized />
                    </div>
                  </div>
                </div>
              </li>;
            })}
          </ol> : <div className={styles.emptyTrack}>
            <Flag aria-hidden="true" size={30} />
            <p>{draw ? "Tất cả tay đua đã được gọi tên." : "Thêm danh sách để mở đường đua."}</p>
          </div>}
          <div className={styles.progress} aria-hidden="true">{race && <span style={{ animationDuration: `${raceMs}ms` }} />}</div>
        </div>

        <div className={styles.stageFooter}>
          <div aria-live="polite" className={styles.result}>
            {race ? <p>Đang đua lượt {turn + 1}…</p>
              : winnerName ? <><span><Trophy size={17} aria-hidden="true" /> Về nhất lượt {turn}</span><strong>{winnerName}</strong></>
                : <p>{draw ? "Sẵn sàng xuất phát." : "Chưa có danh sách."}</p>}
          </div>
          <button className={styles.raceButton} type="button" onClick={startRace} disabled={busy || editing || !remaining.length}>
            <Play size={18} aria-hidden="true" />
            {race ? "Đang đua" : pending && !editing ? "Đang chuẩn bị…" : turn ? "Quay tiếp" : "Bắt đầu đua"}
          </button>
        </div>
        {error && !editing && <p className={styles.error} role="alert">{error}</p>}
      </section>

      <aside className={styles.sidebar} aria-label="Điều khiển Lucky Draw">
        {editing ? <form className={styles.panel} onSubmit={setup}>
          <h3>Danh sách tham gia</h3>
          <label htmlFor="lucky-names">Mỗi người một dòng</label>
          <textarea id="lucky-names" value={names} onChange={event => setNames(event.target.value)} rows={9}
            placeholder={"Nguyễn Minh Anh\nTrần Khánh Linh\nLê Hoàng Nam"} required disabled={busy} />
          {error && <p className={styles.error} role="alert">{error}</p>}
          <div className={styles.panelActions}>
            <button type="submit" className="button primary" disabled={busy}>{pending ? "Đang lưu…" : "Lưu danh sách"}</button>
            {draw && <button type="button" className="button outline" disabled={busy} onClick={() => { setEditing(false); setError(""); }}>Hủy</button>}
          </div>
        </form> : <section className={styles.panel}>
          <div className={styles.panelHead}>
            <h3>Kết quả</h3>
            <span>{turn}/{draw?.names.length ?? 0}</span>
          </div>
          {draw && turn > 0 ? <ol className={styles.winners} aria-label="Người thắng theo thứ tự quay">
            {draw.winners.map((index, position) => <li key={index}>
              <span aria-hidden="true">{position + 1}</span><strong>{draw.names[index]}</strong>
            </li>)}
          </ol> : <p>Người về nhất sẽ tự rời danh sách ở lượt tiếp theo.</p>}
          <button type="button" className="button outline" disabled={busy} onClick={() => { setNames(draw?.names.join("\n") ?? ""); setError(""); setEditing(true); }}>
            <RotateCcw size={16} aria-hidden="true" /> Danh sách mới
          </button>
        </section>}
      </aside>
    </div>
  </section>;
}
