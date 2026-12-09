"use client";

import Image from "next/image";
import { Flag, Trophy } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  alignRaceCrossing, crossingLane, crossingSteer, isCrossingCrash, isRaceProjectile, luckyRacerImage,
  raceClock, raceCrossings, raceGrid, raceHitMotion, raceProgress, raceSlowdown, raceTrickPair, raceTrickSchedule,
  trickContact, trickPose, type RaceCar, type RaceCrossing, type RaceImpactKind, type Racer,
  type RaceSlowdown, type RaceTrick, type RaceTrickKind,
} from "@/lib/lucky-race";
import { cityCrosswalks, trackAt, trackHud } from "./lucky-race-course";
import { paintCrashStars, paintDriverLabels, paintTrick, trickComment, type PositionedCar, type RacePoint } from "./lucky-race-effects";
import { crossingComment, paintCrossing, paintCrosswalks } from "./lucky-race-street";
import styles from "./lucky-draw.module.css";

const backdrop = "/illustrations/minigame/duong-dua-pho-cao.webp";
const hudPosition = { left: trackHud.x * 100 + "%", top: trackHud.y * 100 + "%" };
const colors = ["#ffd087", "#b8e7bb", "#9ccfff", "#ffab97", "#e6bcff", "#fae46f", "#a8e9df"];
const finishPieces = [...colors, ...colors].map((color, index, pieces) => {
  const angle = index / pieces.length * Math.PI * 2;
  const radius = index % 2 ? 95 : 160;
  return { backgroundColor: color, "--finish-x": Math.cos(angle) * radius + "px",
    "--finish-y": Math.sin(angle) * radius + "px" } as CSSProperties;
});
const cell = 128;

type Scene = { width: number; height: number };
type Race = { startedAt: number; winner: number; durationMs: number };
type Lead = { car: RaceCar; progress: number };
type ActiveTrick = RaceTrick & { actor: RaceCar; target: RaceCar; missed: boolean };

function crashCar(scene: Scene, car: RaceCar, progress: number, kind: RaceTrickKind | "animal", phase: number, size: number) {
  const response = raceHitMotion(kind, phase);
  const side = car.lane < 0 ? 1 : -1;
  const point = trackAt(scene, progress, car.lane + response.slide * side);
  point.y += response.lift * size;
  return { point, fall: response.fall, rotation: (point.vx < 0 ? -1 : 1) * response.rotation };
}

function moveTrick(scene: Scene, stunt: ActiveTrick, phase: number, progressOf: (car: RaceCar) => number, size: number) {
  const pose = trickPose(stunt.kind, phase);
  const actorProgress = progressOf(stunt.actor);
  const targetProgress = progressOf(stunt.target);
  const steer = isRaceProjectile(stunt.kind) ? 0 : pose.lunge * (stunt.kind === "kick" ? .65 : .90);
  const approach = Math.max(0, Math.min(.014, targetProgress - actorProgress));
  const actor = trackAt(scene, actorProgress + approach * steer,
    stunt.actor.lane + (stunt.target.lane - stunt.actor.lane) * steer);
  if (!stunt.missed) {
    const hit = crashCar(scene, stunt.target, targetProgress, stunt.kind, phase, size);
    return { actor, hit, aim: hit.point };
  }
  const side = stunt.target.lane < 0 ? 1 : -1;
  const point = trackAt(scene, targetProgress, stunt.target.lane + side * pose.lunge * .86);
  const aim = trackAt(scene, targetProgress, stunt.target.lane - side * .34);
  return { actor, hit: { point, fall: 0, rotation: side * pose.lunge * .25 }, aim };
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

export function LuckyRaceTrack({ racers, race, winner, onImpact }: {
  racers: Racer[]; race: Race | null; winner: { name: string; turn: number } | null;
  onImpact: (kind: RaceImpactKind) => void;
}) {
  const screen = useRef<HTMLCanvasElement>(null);
  const previousCrossings = useRef<{ start: number; cues: RaceCrossing[] } | null>(null);
  const [view, setView] = useState<{
    start: number; seconds: number; leaders: Racer[];
    comment: string | null;
  } | null>(null);

  useEffect(() => {
    const canvas = screen.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const sprite = document.createElement("canvas");
    sprite.width = 0;
    const source = new window.Image();
    const cars = raceGrid(racers, race?.winner);
    const previous = previousCrossings.current;
    const crossings = !race ? [] : previous?.start === race.startedAt ? previous.cues
      : raceCrossings(cars, cityCrosswalks, race.durationMs, Math.random, previous?.cues);
    if (race) previousCrossings.current = { start: race.startedAt, cues: crossings };
    const cues = race ? raceTrickSchedule(race.durationMs, cars.length).filter(cue =>
      !crossings.some(crossing => cue.start < crossing.start + crossing.length && crossing.start < cue.start + cue.length)) : [];
    const labelCache = new Map<string, { text: string; width: number }>();
    const slowdowns = new Map<number, RaceSlowdown[]>();
    const progressAt = (car: RaceCar, at: number) =>
      raceProgress(car, at, race?.durationMs ?? 1, slowdowns.get(car.index), car.index === race?.winner);
    const slowCar = (car: RaceCar, kind: RaceTrickKind | "animal", start: number, length: number) => {
      const hits = slowdowns.get(car.index) ?? [];
      hits.push(raceSlowdown(kind, start, length));
      slowdowns.set(car.index, hits);
    };
    let pair: ReturnType<typeof raceTrickPair> = null;
    let lastCue: RaceTrick | RaceCrossing | undefined;
    let crossing: RaceCrossing | undefined;
    let impactPlayed = false;
    let missed = false;
    let frame = 0;
    let lastFrame = -Infinity;
    let lastUpdate = -Infinity;
    let scene: Scene | undefined;

    const paint = (now: number) => {
      if (!scene) return;
      const elapsed = race ? Math.max(0, now - race.startedAt) : 0;
      const fraction = race ? Math.min(1, elapsed / race.durationMs) : 0;
      const progressOf = (car: RaceCar) => progressAt(car, elapsed);
      const shouldDraw = fraction === 1 || now - lastFrame >= (cars.length > 180 ? 27 : 12);
      if (shouldDraw) {
        lastFrame = now;
        context.clearRect(0, 0, scene.width, scene.height);
        paintCrosswalks(context, scene);
        paintGate(context, scene);
        const size = Math.min(84, Math.max(13, scene.height * .14 / Math.max(1, (cars.length / 12) ** .34)));
        const featuredSize = Math.max(29, size);
        const cue = cues.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const streetCue = crossings.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const sceneCue = streetCue ?? cue;
        const cueChanged = sceneCue !== lastCue;
        if (cueChanged) {
          lastCue = sceneCue;
          impactPlayed = false;
          crossing = streetCue && race ? alignRaceCrossing(streetCue, cars, race.durationMs, progressAt) : undefined;
          const hitAt = cue ? cue.start + cue.length * trickContact(cue.kind) : 0;
          pair = cue && race ? raceTrickPair(cars, hitAt / race.durationMs, cue.kind, Math.random, car => progressAt(car, hitAt)) : null;
          missed = !!cue && isRaceProjectile(cue.kind) && Math.random() < .18;
          if (cue && pair && !missed) slowCar(pair.target, cue.kind, cue.start, cue.length);
          if (crossing && isCrossingCrash(crossing)) slowCar(crossing.target, "animal", crossing.start, crossing.length);
        }
        const phase = sceneCue ? (elapsed - sceneCue.start) / sceneCue.length : 0;
        const contact = sceneCue ? phase >= trickContact(sceneCue.kind) : false;
        const newImpact = contact && !impactPlayed;
        const stunt = cue && pair ? { ...cue, ...pair, missed } : null;
        const motion = stunt ? moveTrick(scene, stunt, phase, progressOf, featuredSize) : null;
        const animalCrash = crossing && isCrossingCrash(crossing)
          ? crashCar(scene, crossing.target, progressOf(crossing.target), "animal", phase, featuredSize) : null;
        const leads: Lead[] = [];
        const drivers: PositionedCar[] = [];
        for (const car of cars) {
          const progress = progressOf(car);
          const featured = motion && stunt ? (car.index === stunt.actor.index ? motion.actor
            : car.index === stunt.target.index ? motion.hit.point : null)
            : crossing && animalCrash && car.index === crossing.target.index ? animalCrash.point : null;
          const lane = crossing ? crossingSteer(crossing, car, progress, phase) : car.lane;
          const point = featured ?? trackAt(scene, progress, lane);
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
          paintCar(context, sprite, stunt.target, motion.hit.point, featuredSize, motion.hit.rotation);
          priority.unshift(stunt.actor.index, stunt.target.index);
        }
        if (crossing) {
          priority.unshift(crossing.target.index);
          if (animalCrash) {
            paintCar(context, sprite, crossing.target, animalCrash.point, featuredSize, animalCrash.rotation);
            paintCrashStars(context, animalCrash.point, animalCrash.fall, elapsed);
          }
          paintCrossing(context, scene, crossing, trackAt(scene, crossing.progress, crossingLane(crossing, phase)), phase);
        }
        if (newImpact && sceneCue) {
          impactPlayed = true;
          if (!stunt?.missed) onImpact(crossing && !animalCrash ? "pedestrian" : sceneCue.kind);
        }
        paintDriverLabels(context, scene, drivers, size, priority, elapsed, labelCache, colors);
        if (motion && stunt) paintTrick(context, stunt.kind, motion.actor, motion.aim, phase, motion.hit.fall, elapsed, stunt.missed);
        if (race && (cueChanged || newImpact || now - lastUpdate >= 230 || fraction === 1)) {
          lastUpdate = now;
          let comment = null;
          if (crossing) {
            comment = crossingComment(crossing, contact);
          } else if (stunt && contact) {
            comment = stunt.missed ? stunt.target.name + " đánh lái, né món đồ của " + stunt.actor.name + " trong gang tấc!"
              : trickComment(stunt.kind, stunt.actor.name, stunt.target.name);
          }
          setView({
            start: race.startedAt, seconds: Math.max(0, Math.ceil((race.durationMs - elapsed) / 1000)),
            leaders: leads.map(({ car }) => car),
            comment,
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
  const seconds = live?.seconds ?? (race?.durationMs ?? 0) / 1000;
  return <div className={styles.raceway}>
    <div className={styles.trackScene}>
      <Image src={backdrop} alt="" fill unoptimized priority className={styles.trackBackdrop} />
      <canvas ref={screen} className={styles.trackCanvas} aria-hidden="true" />
      {winner && !race && view?.seconds === 0 && <div key={winner.turn} className={styles.finishConfetti} style={hudPosition} aria-hidden="true">
        {finishPieces.map((style, index) => <i key={index} style={style} />)}
      </div>}
      {winner && !race && <div className={styles.trackWinner} style={hudPosition} role="status">
        <span><Trophy size={17} aria-hidden="true" /> Về nhất lượt {winner.turn}</span>
        <strong>{winner.name}</strong>
      </div>}
      {race && live?.comment && <div className={styles.trickCall}>{live.comment}</div>}
    </div>
    {race ? <div className={styles.raceStrip}>
      <ol className={styles.leaders} aria-label="Các tay đua đang dẫn đầu">
        {live?.leaders.map(({ index, name }) => <li key={index}>
          <span aria-hidden="true">{index + 1}</span>
          <strong title={name}>{name}</strong>
        </li>)}
      </ol>
      <time className={styles.raceClock} dateTime={"PT" + seconds + "S"} aria-label={seconds + " giây còn lại"}>
        {raceClock(seconds)}
      </time>
    </div> : <p className={styles.trackCaption}><Flag size={15} aria-hidden="true" /> Đua phố <span>Vạch đích ca rô</span></p>}
  </div>;
}
