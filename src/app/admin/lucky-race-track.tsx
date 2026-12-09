"use client";

import Image from "next/image";
import { Flag, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  lapProgress, luckyRacerImage, raceClock, raceGrid, raceTrickPair, raceTrickSchedule,
  type RaceCar, type Racer, type RaceTrickKind,
} from "@/lib/lucky-race";
import { paintDriverLabels, paintTrick, trickMotion, trickNames, type PositionedCar, type RacePoint } from "./lucky-race-effects";
import styles from "./lucky-draw.module.css";

const backdrop = "/illustrations/minigame/duong-dua-rung-cao-uon-luon.webp";
const colors = ["#ffd087", "#b8e7bb", "#9ccfff", "#ffab97", "#e6bcff", "#fae46f", "#a8e9df"];
const cell = 128;

// Centerline positions on the 950 × 535 artwork preview, beginning at the finish gate.
const anchors: [number, number][] = [
  [475, 409], [557, 409], [639, 409], [721, 408], [792, 384], [838, 334], [855, 270], [840, 205],
  [804, 156], [744, 135], [670, 144], [600, 170], [535, 199], [475, 210], [410, 199], [344, 172],
  [277, 145], [207, 138], [144, 158], [104, 207], [87, 270], [103, 333], [151, 383], [220, 407],
  [302, 409], [388, 409],
].map(([x, y]) => [x / 950, y / 535]);
const trackWidth = .13;
type Scene = { width: number; height: number };
type Race = { startedAt: number; winner: number; durationMs: number };
type Lead = { car: RaceCar; progress: number };

function interpolate(a: number, b: number, c: number, d: number, t: number) {
  const position = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  const tangent = .5 * (c - a + t * (2 * (2 * a - 5 * b + 4 * c - d) + 3 * t * (3 * (b - c) + d - a)));
  return [position, tangent];
}

function trackAt(scene: Scene, progress: number, lane: number) {
  const length = anchors.length;
  const offset = (((progress % 1) + 1) % 1) * length;
  const index = Math.floor(offset);
  const t = offset - index;
  const a = anchors[(index + length - 1) % length];
  const b = anchors[index];
  const c = anchors[(index + 1) % length];
  const d = anchors[(index + 2) % length];
  const [x, dx] = interpolate(a[0], b[0], c[0], d[0], t);
  const [y, dy] = interpolate(a[1], b[1], c[1], d[1], t);
  const vx = dx * scene.width;
  const vy = dy * scene.height;
  const speed = Math.hypot(vx, vy) || 1;
  const lateral = scene.height * trackWidth * lane * .43;
  return { x: x * scene.width - vy / speed * lateral, y: y * scene.height + vx / speed * lateral, vx, vy };
}

function paintGate(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { x, y } = trackAt(scene, 0, 0);
  const tile = scene.height * trackWidth / 8;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#132e27" : "#fff5c8";
      ctx.fillRect(x + (col - 1) * tile, y + (row - 4) * tile, tile, tile);
    }
  }
}

function paintCar(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, car: RaceCar, point: RacePoint, size: number) {
  const { x, y, vx, vy } = point;
  const direction = vx < 0 ? -1 : 1;
  const lean = Math.abs(vy) > Math.abs(vx) * .43 ? Math.sign(vy * direction) : 0;
  const color = colors[car.index % colors.length];
  if (sprite.width) {
    const column = (direction === 1 ? 0 : 3) + lean + 1;
    ctx.drawImage(sprite, column * cell, 0, cell, cell, x - size / 2, y - size * .62, size, size);
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, size * .13), 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function LuckyRaceTrack({ racers, race, durationMs, winner }: {
  racers: Racer[]; race: Race | null; durationMs: number; winner: { name: string; turn: number } | null;
}) {
  const screen = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<{
    start: number; seconds: number; leaders: Racer[];
    trick: { kind: RaceTrickKind; actor: string; target: string } | null;
  } | null>(null);

  useEffect(() => {
    const canvas = screen.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const sprite = document.createElement("canvas");
    sprite.width = 0;
    const source = new window.Image();
    const cars = raceGrid(racers, race?.winner);
    const cues = race ? raceTrickSchedule(race.durationMs, cars.length) : [];
    const labelCache = new Map<string, { text: string; width: number }>();
    let pair: ReturnType<typeof raceTrickPair> = null;
    let lastCue = -1;
    let frame = 0;
    let lastFrame = -Infinity;
    let lastUpdate = -Infinity;
    let scene: Scene | undefined;

    const paint = (now: number) => {
      if (!scene) return;
      const elapsed = race ? Math.max(0, now - race.startedAt) : 0;
      const fraction = race ? Math.min(1, elapsed / race.durationMs) : 0;
      const shouldDraw = fraction === 1 || now - lastFrame >= (cars.length > 180 ? 27 : 12);
      if (shouldDraw) {
        lastFrame = now;
        context.clearRect(0, 0, scene.width, scene.height);
        paintGate(context, scene);
        const size = Math.min(61, Math.max(13, scene.height * .14 / Math.max(1, (cars.length / 12) ** .34)));
        const cue = cues.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const cueNumber = cue?.number ?? -1;
        const cueChanged = cueNumber !== lastCue;
        if (cueChanged) {
          lastCue = cueNumber;
          pair = cue ? raceTrickPair(cars, fraction, cue.number) : null;
        }
        const phase = cue ? (elapsed - cue.start) / cue.length : 0;
        const stunt = cue && pair ? { kind: cue.kind, ...pair } : null;
        const motion = stunt ? trickMotion(stunt.kind,
          trackAt(scene, lapProgress(stunt.actor, fraction), stunt.actor.lane),
          trackAt(scene, lapProgress(stunt.target, fraction), stunt.target.lane),
          phase, size) : null;
        const leads: Lead[] = [];
        const drivers: PositionedCar[] = [];
        for (const car of cars) {
          const progress = lapProgress(car, fraction);
          const point = motion && stunt && car.index === stunt.actor.index ? motion.actor
            : motion && stunt && car.index === stunt.target.index ? motion.target
              : trackAt(scene, progress, car.lane);
          drivers.push({ car, point });
          paintCar(context, sprite, car, point, size);
          if (leads.length < 3 || progress > leads[leads.length - 1].progress) {
            leads.push({ car, progress });
            leads.sort((a, b) => b.progress - a.progress);
            if (leads.length > 3) leads.pop();
          }
        }
        const priority = leads.map(({ car }) => car.index);
        if (stunt) priority.unshift(stunt.actor.index, stunt.target.index);
        paintDriverLabels(context, scene, drivers, size, priority, elapsed, labelCache, colors);
        if (motion && stunt) paintTrick(context, stunt.kind, motion.actor, motion.target, phase, motion.contact);
        if (race && (cueChanged || now - lastUpdate >= 230 || fraction === 1)) {
          lastUpdate = now;
          setView({
            start: race.startedAt, seconds: Math.max(0, Math.ceil((race.durationMs - elapsed) / 1000)),
            leaders: leads.map(({ car }) => car),
            trick: stunt ? { kind: stunt.kind, actor: stunt.actor.name, target: stunt.target.name } : null,
          });
        }
      }
      if (race && fraction < 1) frame = requestAnimationFrame(paint);
    };

    const refresh = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2, 1900 / width, 1150 / height);
      scene = { width, height };
      labelCache.clear();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      cancelAnimationFrame(frame);
      lastFrame = -Infinity;
      paint(performance.now());
    };

    source.onload = () => {
      sprite.width = cell * 6;
      sprite.height = cell;
      const atlas = sprite.getContext("2d");
      if (!atlas) return;
      const width = 92;
      const height = width * source.naturalHeight / source.naturalWidth;
      for (let column = 0; column < 6; column++) {
        atlas.save();
        atlas.translate((column + .5) * cell, cell / 2);
        atlas.rotate((column % 3 - 1) * .28);
        atlas.scale(column < 3 ? 1 : -1, 1);
        atlas.drawImage(source, -width / 2, -height / 2, width, height);
        atlas.restore();
      }
      refresh();
    };
    source.src = luckyRacerImage;
    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    refresh();
    return () => {
      source.onload = null;
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [racers, race]);

  const live = view?.start === race?.startedAt ? view : null;
  const seconds = live?.seconds ?? (race?.durationMs ?? durationMs) / 1000;
  return <div className={styles.raceway}>
    <div className={styles.trackScene}>
      <Image src={backdrop} alt="" fill unoptimized priority className={styles.trackBackdrop} />
      <canvas ref={screen} className={styles.trackCanvas} aria-hidden="true" />
      {winner && !race ? <div className={`${styles.trackCenter} ${styles.trackWinner}`} role="status">
        <span><Trophy size={17} aria-hidden="true" /> Về nhất lượt {winner.turn}</span>
        <strong>{winner.name}</strong>
      </div> : <div className={styles.trackCenter} aria-hidden="true">
        <span>{race ? "Còn lại" : "Thời gian đua"}</span>
        <strong>{raceClock(seconds)}</strong>
        <div className={styles.lapMeter}><i style={{ width: `${race ? 100 - seconds * 100_000 / race.durationMs : 0}%` }} /></div>
      </div>}
      {race && live?.trick && <div className={styles.trickCall} aria-hidden="true">
        <strong>{trickNames[live.trick.kind]}</strong>
        <span>{live.trick.actor} và {live.trick.target}</span>
      </div>}
    </div>
    {race && live?.leaders.length ? <ol className={styles.leaders} aria-label="Các tay đua đang dẫn đầu">
      {live.leaders.map(({ index, name }) => <li key={index}>
        <span aria-hidden="true">{index + 1}</span>
        <strong title={name}>{name}</strong>
      </li>)}
    </ol> : <p className={styles.trackCaption}><Flag size={15} aria-hidden="true" /> Một vòng đua <span>Vạch đích ca rô</span></p>}
  </div>;
}
