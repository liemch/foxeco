"use client";

import Image from "next/image";
import { Flag, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  isRaceProjectile, lapProgress, luckyRacerImage, raceClock, raceGrid, raceTrickPair, raceTrickSchedule, trickContact, trickPose,
  type RaceCar, type Racer, type RaceTrick, type RaceTrickKind,
} from "@/lib/lucky-race";
import { trackAt, trackHud } from "./lucky-race-course";
import { paintDriverLabels, paintTrick, trickNames, type PositionedCar, type RacePoint } from "./lucky-race-effects";
import styles from "./lucky-draw.module.css";

const backdrop = "/illustrations/minigame/duong-dua-rung-cao-nhieu-cua.webp";
const hudPosition = { left: trackHud.x * 100 + "%", top: trackHud.y * 100 + "%" };
const colors = ["#ffd087", "#b8e7bb", "#9ccfff", "#ffab97", "#e6bcff", "#fae46f", "#a8e9df"];
const cell = 128;

type Scene = { width: number; height: number };
type Race = { startedAt: number; winner: number; durationMs: number };
type Lead = { car: RaceCar; progress: number };
type ActiveTrick = RaceTrick & { actor: RaceCar; target: RaceCar };

function moveTrick(scene: Scene, stunt: ActiveTrick, phase: number, fraction: number, duration: number, size: number) {
  const contact = trickContact(stunt.kind);
  const pose = trickPose(stunt.kind, phase);
  const actorProgress = lapProgress(stunt.actor, fraction);
  const targetProgress = lapProgress(stunt.target, fraction);
  const contactFraction = (stunt.start + stunt.length * contact) / duration;
  const sinceHit = Math.max(0, targetProgress - lapProgress(stunt.target, contactFraction));
  const skid = Math.min(.028, sinceHit * .82) * (1 - pose.recovery);
  const steer = isRaceProjectile(stunt.kind) ? 0 : pose.lunge * (stunt.kind === "kick" ? .65 : .90);
  const actor = trackAt(scene, actorProgress + (targetProgress - actorProgress) * steer,
    stunt.actor.lane + (stunt.target.lane - stunt.actor.lane) * steer);
  const target = trackAt(scene, targetProgress - skid, stunt.target.lane);
  const side = target.vx < 0 ? -1 : 1;
  target.y += pose.fall * size * .14;
  return { actor, target, fall: pose.fall, rotation: side * pose.fall * 1.68 };
}

function paintGate(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { x, y } = trackAt(scene, 0, 0);
  const shoulder = trackAt(scene, 0, 1);
  const dx = shoulder.x - x;
  const dy = shoulder.y - y;
  const tile = Math.hypot(dx, dy) / .43 / 8;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx) - Math.PI / 2);
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#132e27" : "#fff5c8";
      ctx.fillRect((col - 1) * tile, (row - 4) * tile, tile, tile);
    }
  }
  ctx.restore();
}

function paintCar(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, car: RaceCar, point: RacePoint, size: number, rotation = 0) {
  const { x, y, vx, vy } = point;
  const direction = vx < 0 ? -1 : 1;
  const lean = Math.abs(vy) > Math.abs(vx) * .43 ? Math.sign(vy * direction) : 0;
  const color = colors[car.index % colors.length];
  if (sprite.width) {
    const column = (direction === 1 ? 0 : 3) + lean + 1;
    if (rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
      ctx.drawImage(sprite, column * cell, 0, cell, cell, -size / 2, -size * .62, size, size);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, column * cell, 0, cell, cell, x - size / 2, y - size * .62, size, size);
    }
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, size * .13), 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function LuckyRaceTrack({ racers, race, durationMs, winner, onImpact }: {
  racers: Racer[]; race: Race | null; durationMs: number; winner: { name: string; turn: number } | null;
  onImpact: (kind: RaceTrickKind) => void;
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
    let lastCue: RaceTrick | undefined;
    let impactPlayed = false;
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
        const size = Math.min(84, Math.max(13, scene.height * .14 / Math.max(1, (cars.length / 12) ** .34)));
        const featuredSize = Math.max(29, size);
        const cue = cues.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const cueChanged = cue !== lastCue;
        if (cueChanged) {
          lastCue = cue;
          impactPlayed = false;
          pair = cue && race ? raceTrickPair(cars, (cue.start + cue.length * trickContact(cue.kind)) / race.durationMs, cue.kind) : null;
        }
        const phase = cue ? (elapsed - cue.start) / cue.length : 0;
        const stunt = cue && pair ? { ...cue, ...pair } : null;
        const motion = stunt && race ? moveTrick(scene, stunt, phase, fraction, race.durationMs, featuredSize) : null;
        const leads: Lead[] = [];
        const drivers: PositionedCar[] = [];
        for (const car of cars) {
          const progress = lapProgress(car, fraction);
          const featured = motion && stunt && (car.index === stunt.actor.index ? motion.actor
            : car.index === stunt.target.index ? motion.target : null);
          const point = featured ?? trackAt(scene, progress, car.lane);
          drivers.push({ car, point });
          if (!featured) paintCar(context, sprite, car, point, size);
          if (leads.length < 3 || progress > leads[leads.length - 1].progress) {
            leads.push({ car, progress });
            leads.sort((a, b) => b.progress - a.progress);
            if (leads.length > 3) leads.pop();
          }
        }
        const priority = leads.map(({ car }) => car.index);
        if (motion && stunt) {
          paintCar(context, sprite, stunt.actor, motion.actor, featuredSize);
          paintCar(context, sprite, stunt.target, motion.target, featuredSize, motion.rotation);
          priority.unshift(stunt.actor.index, stunt.target.index);
          if (!impactPlayed && phase >= trickContact(stunt.kind)) {
            impactPlayed = true;
            onImpact(stunt.kind);
          }
        }
        paintDriverLabels(context, scene, drivers, size, priority, elapsed, labelCache, colors);
        if (motion && stunt) paintTrick(context, stunt.kind, motion.actor, motion.target, phase, motion.fall, elapsed);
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
  }, [racers, race, onImpact]);

  const live = view?.start === race?.startedAt ? view : null;
  const seconds = live?.seconds ?? (race?.durationMs ?? durationMs) / 1000;
  return <div className={styles.raceway}>
    <div className={styles.trackScene}>
      <Image src={backdrop} alt="" fill unoptimized priority className={styles.trackBackdrop} />
      <canvas ref={screen} className={styles.trackCanvas} aria-hidden="true" />
      {winner && !race ? <div className={`${styles.trackCenter} ${styles.trackWinner}`} style={hudPosition} role="status">
        <span><Trophy size={17} aria-hidden="true" /> Về nhất lượt {winner.turn}</span>
        <strong>{winner.name}</strong>
      </div> : <div className={styles.trackCenter} style={hudPosition} aria-hidden="true">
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
