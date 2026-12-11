"use client";

import Image from "next/image";
import { Flag, Map as MapIcon, Maximize, Play, RotateCcw, Timer, Video, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { luckyDrawAction } from "@/app/actions";
import type { LuckyDraw } from "@/lib/lucky-draw";
import { luckyRacerImage, luckyRaceTiming, raceDuration, raceFinish, raceGrid, raceLaunch } from "@/lib/lucky-race";
import { enableRaceAudio, soundRaceEffect, soundRaceFinish, soundRaceStart, type RaceAudio, type RaceSound } from "./lucky-race-audio";
import type { RaceCameraMode } from "./lucky-race-camera";
import { LuckyRaceTrack, type TrackRace } from "./lucky-race-track";
import styles from "./lucky-draw.module.css";

type ActiveRace = TrackRace & { result: LuckyDraw };
type WinningRide = { drawId: string; turn: number; vehicle: number; startedAt?: number };
const durationKey = "foxeco-lucky-race-seconds";
const cameraKey = "foxeco-lucky-race-camera";
const durationPresets = [15, 30, 45, 60, 120];

export function LuckyDrawGame({ initialDraw }: { initialDraw: LuckyDraw | null }) {
  const [draw, setDraw] = useState(initialDraw);
  const [editing, setEditing] = useState(!initialDraw);
  const [names, setNames] = useState("");
  const [pending, setPending] = useState(false);
  const [race, setRace] = useState<ActiveRace | null>(null);
  const [winningRide, setWinningRide] = useState<WinningRide | null>(null);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [sound, setSound] = useState(true);
  const [camera, setCamera] = useState<RaceCameraMode>("leaders");
  const [seconds, setSeconds] = useState(String(luckyRaceTiming.defaultSeconds));
  const stage = useRef<HTMLElement>(null);
  const fullscreenButton = useRef<HTMLButtonElement>(null);
  const lastTap = useRef<{ time: number; x: number; y: number } | null>(null);
  const audio = useRef<RaceAudio | null>(null);
  const playEffect = useCallback((kind: RaceSound) => soundRaceEffect(audio.current, kind), []);

  const remaining = useMemo(() => {
    const won = new Set(draw?.winners);
    return (draw?.names ?? []).map((name, index) => ({ name, index })).filter(({ index }) => !won.has(index));
  }, [draw]);
  const turn = draw?.winners.length ?? 0;
  const latest = draw?.winners.at(-1);
  const winnerName = latest === undefined ? null : draw?.names[latest];
  const ride = winningRide?.drawId === draw?.id && winningRide?.turn === turn ? winningRide : null;
  const busy = pending || race !== null;
  const durationMs = raceDuration(seconds);
  const canRace = !busy && !editing && remaining.length > 0 && durationMs !== null;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(durationKey);
      if (saved && raceDuration(saved) !== null) setSeconds(saved);
      if (window.localStorage.getItem(cameraKey) === "whole") setCamera("whole");
    } catch { /* The default works when browser storage is disabled. */ }
  }, []);

  useEffect(() => {
    if (!race) return;
    const finish = window.setTimeout(() => {
      soundRaceFinish(audio.current);
      setDraw(race.result);
      setRace(null);
    }, Math.max(0, race.startedAt + race.durationMs + raceFinish.holdMs + raceFinish.fireworksMs - performance.now()));
    return () => window.clearTimeout(finish);
  }, [race]);

  useEffect(() => () => {
    if (audio.current) void audio.current.context.close().catch(() => {});
    audio.current = null;
  }, []);

  const leaveFullscreen = useCallback(async () => {
    if (stage.current && document.fullscreenElement === stage.current) {
      await document.exitFullscreen().catch(() => {});
      if (document.fullscreenElement === stage.current) return;
    }
    setExpanded(false);
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    stage.current?.focus({ preventScroll: true });
    function fullscreenChanged() {
      if (document.fullscreenElement !== stage.current) setExpanded(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") void leaveFullscreen();
    }
    document.addEventListener("fullscreenchange", fullscreenChanged);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", fullscreenChanged);
      document.removeEventListener("keydown", escape);
      document.body.style.overflow = previousOverflow;
      lastTap.current = null;
      fullscreenButton.current?.focus({ preventScroll: true });
    };
  }, [expanded, leaveFullscreen]);

  function openFullscreen() {
    setExpanded(true);
    void stage.current?.requestFullscreen?.().catch(() => {});
  }

  function handleStageTap(event: PointerEvent<HTMLElement>) {
    if (!expanded || !event.isPrimary || event.button !== 0 || (event.target instanceof Element && event.target.closest("button"))) return;
    const tap = { time: event.timeStamp, x: event.clientX, y: event.clientY };
    const previous = lastTap.current;
    lastTap.current = tap;
    if (previous && tap.time - previous.time < 350 && Math.hypot(tap.x - previous.x, tap.y - previous.y) < 30) {
      lastTap.current = null;
      void leaveFullscreen();
    }
  }

  function toggleSound() {
    if (sound) {
      const output = audio.current;
      if (output) output.volume.gain.setTargetAtTime(0, output.context.currentTime, .02);
    } else {
      audio.current = enableRaceAudio(audio.current);
      if (race) soundRaceStart(audio.current, race);
    }
    setSound(!sound);
  }

  function changeDuration(value: string) {
    setSeconds(value);
    if (raceDuration(value) === null) return;
    try {
      window.localStorage.setItem(durationKey, value);
    } catch { /* The current selection still works. */ }
  }

  function changeCamera(mode: RaceCameraMode) {
    setCamera(mode);
    try {
      window.localStorage.setItem(cameraKey, mode);
    } catch { /* The current selection still works. */ }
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
    if (busy || !draw || !remaining.length || durationMs === null) return;
    if (sound) audio.current = enableRaceAudio(audio.current);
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
      if (result.winners.length !== turn + 1) {
        setDraw(result);
        return;
      }
      const cars = raceGrid(remaining, winner);
      const winningCar = cars.find(car => car.index === winner);
      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!winningCar || prefersReducedMotion) {
        if (winningCar) setWinningRide({ drawId: result.id, turn: turn + 1, vehicle: winningCar.vehicle });
        soundRaceFinish(audio.current);
        setDraw(result);
        return;
      }
      const startedAt = performance.now() + raceLaunch.readyMs;
      const next = { result, winner, cars, startedAt, durationMs };
      setWinningRide({ drawId: result.id, turn: turn + 1, vehicle: winningCar.vehicle, startedAt });
      soundRaceStart(audio.current, next);
      setRace(next);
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
      <Image src={luckyRacerImage} alt="" className={styles.mastheadFox} width={310} height={281} priority />
    </header>

    <div className={editing ? `${styles.layout} ${styles.withEditor}` : styles.layout}>
      <section ref={stage} className={`${styles.stage} ${expanded ? styles.expanded : ""}`}
        aria-labelledby={expanded ? undefined : "lucky-track-heading"} aria-label={expanded ? "Đường đua toàn màn hình" : undefined}
        tabIndex={-1} onPointerUp={handleStageTap}>
        <div className={styles.stageHead}>
          <div>
            <h3 id="lucky-track-heading">Đường đua</h3>
            <p>{remaining.length} tay đua còn lại</p>
          </div>
          <div className={styles.stageControls}>
            <button type="button" className={styles.screenButton} onClick={toggleSound} aria-label="Âm thanh đường đua"
              aria-pressed={sound} title={sound ? "Tắt âm thanh" : "Bật âm thanh"}>
              {sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
            </button>
            <button ref={fullscreenButton} type="button" className={styles.screenButton} onClick={openFullscreen} aria-label="Mở toàn màn hình" title="Mở toàn màn hình">
              <Maximize size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className={styles.raceSettings}>
          <label className={styles.durationLabel} htmlFor="lucky-duration"><Timer size={18} aria-hidden="true" /> Thời gian đua</label>
          <div className={styles.timeInput}>
            <input type="number" id="lucky-duration" inputMode="numeric" value={seconds} disabled={busy}
              min={luckyRaceTiming.minSeconds} max={luckyRaceTiming.maxSeconds} step={1}
              aria-invalid={durationMs === null} aria-describedby={durationMs === null ? "lucky-duration-error" : undefined}
              onChange={event => changeDuration(event.target.value)} />
            <span aria-hidden="true">giây</span>
          </div>
          <div className={styles.presets} role="group" aria-label="Chọn nhanh thời gian đua">
            {durationPresets.map(preset => <button key={preset} type="button" disabled={busy}
              aria-pressed={durationMs === preset * 1000} onClick={() => changeDuration(String(preset))}>{preset} giây</button>)}
          </div>
          <div className={styles.cameraControls} role="group" aria-label="Góc máy">
            <button type="button" aria-pressed={camera === "leaders"} onClick={() => changeCamera("leaders")}>
              <Video size={16} aria-hidden="true" /> Bám tốp đầu
            </button>
            <button type="button" aria-pressed={camera === "whole"} onClick={() => changeCamera("whole")}>
              <MapIcon size={16} aria-hidden="true" /> Toàn sân
            </button>
          </div>
        </div>
        {durationMs === null && <p id="lucky-duration-error" className={`${styles.error} ${styles.stageError}`}>Nhập từ {luckyRaceTiming.minSeconds} đến {luckyRaceTiming.maxSeconds} giây để bắt đầu.</p>}

        <LuckyRaceTrack racers={remaining} race={race} preparing={pending && !editing} onSound={playEffect}
          cameraMode={camera}
          winner={winnerName ? { name: winnerName, turn, vehicle: ride?.vehicle, startedAt: ride?.startedAt } : null} />

        {expanded && <button type="button" className={styles.presentationExit} onClick={() => void leaveFullscreen()}>
          Thoát toàn màn hình
        </button>}
        <div className={styles.stageFooter}>
          <div aria-live="polite" className={styles.result}>
            {race ? <p>Đang đua lượt {turn + 1}…</p>
              : winnerName ? <p>{remaining.length ? "Sẵn sàng quay tiếp." : "Tất cả tay đua đã được gọi tên."}</p>
                : <p>{draw ? "Sẵn sàng xuất phát." : "Chưa có danh sách."}</p>}
          </div>
          {(!expanded || canRace) && <button className={styles.raceButton} type="button" onClick={startRace} disabled={!canRace}>
            <Play size={18} aria-hidden="true" />
            {race ? "Đang đua" : pending && !editing ? "Đang chuẩn bị…" : turn ? "Quay tiếp" : "Bắt đầu đua"}
          </button>}
        </div>
        {error && !editing && <p className={`${styles.error} ${styles.stageError}`} role="alert">{error}</p>}
      </section>

      <aside className={styles.sidebar} aria-label="Điều khiển Lucky Draw">
        {editing ? <form className={styles.panel} onSubmit={setup}>
          <h3>Danh sách tham gia</h3>
          <label htmlFor="lucky-names">Tên hoặc email FPT, mỗi người một dòng</label>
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
        {!editing && remaining.length > 0 && <details className={styles.entrantList}>
          <summary>Danh sách {remaining.length} tay đua còn lại</summary>
          <ul>
            {remaining.map(({ index, name }) => <li key={index}>{name}</li>)}
          </ul>
        </details>}
      </aside>
    </div>
  </section>;
}
