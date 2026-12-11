"use client";

import Image from "next/image";
import { Flag, Trophy } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  alignRaceCrossing, crossingLane, crossingSteer, isCrossingCrash, isRaceProjectile,
  raceClock, raceCrossings, raceFinish, raceFrameTime, raceGrid, raceHitMotion, raceProgress, raceSlowdown, raceTrickPair, raceTrickSchedule, raceVehicles,
  sprintEffort, trickContact, trickPose, type RaceCar, type RaceCrossing, type Racer,
  type RaceLight, type RaceSlowdown, type RaceTrick, type RaceTrickKind,
} from "@/lib/lucky-race";
import type { RaceSound } from "./lucky-race-audio";
import {
  aimRaceCamera, cameraFrame, cameraPoint, crowdedRaceSize, followCamera, paintCameraMap, wholeCamera,
  type CameraAim, type RaceCameraMode,
} from "./lucky-race-camera";
import { cityCrosswalks, finishStraightStart, trackAt } from "./lucky-race-course";
import { paintCrashStars, paintSprintTrail, paintTrick, trickComment, type PositionedCar, type RacePoint } from "./lucky-race-effects";
import { paintDriverLabels, type LabelArea, type LabelMotion } from "./lucky-race-labels";
import { paintRampMotion, paintRamps, planRampFalls, rampMotion, rampRise, type RampMotion } from "./lucky-race-ramps";
import { loadRaceSprites, raceVehiclePortrait, spriteCell, spritePivot } from "./lucky-race-sprites";
import { crossingComment, paintCrossing, paintCrosswalks, paintRacingMarshal } from "./lucky-race-street";
import styles from "./lucky-draw.module.css";

const backdrop = "/illustrations/minigame/duong-dua-do-thi-cong-nghe.webp";
const colors = ["#ffd087", "#b8e7bb", "#9ccfff", "#ffab97", "#e6bcff", "#fae46f", "#a8e9df"];
const startCalls: Record<RaceLight, string> = { red: "Chuẩn bị", yellow: "Sẵn sàng", green: "Xuất phát!" };
const rampFallContact = trickContact("animal");
const fireworkBursts = [
  { left: "24%", top: "37%", delay: 0, turn: 0 },
  { left: "76%", top: "36%", delay: 140, turn: 12 },
  { left: "50%", top: "24%", delay: 380, turn: 7 },
].map(({ left, top, delay, turn }, burst) => ({
  position: { left, top, color: colors[burst * 2], "--burst-delay": `${delay}ms` } as CSSProperties,
  sparks: Array.from({ length: 18 }, (_, spark) => ({
    color: colors[(spark + burst * 2) % colors.length],
    "--spark-angle": `${spark * 20 + turn}deg`,
    "--spark-radius": spark % 2 ? .7 : 1,
  } as CSSProperties)),
}));
type Scene = { width: number; height: number };
export type TrackRace = { startedAt: number; winner: number; durationMs: number; cars: RaceCar[] };
type Driver = PositionedCar & {
  ground: RacePoint; jump: RampMotion | null; rotation: number; rampFall: number; effort: number; finishedFirst: boolean;
};
type Lead = Driver & { progress: number };
type ActiveTrick = RaceTrick & { actor: RaceCar; target: RaceCar; missed: boolean };
type FinishPhase = "hold" | "fireworks";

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

function paintCar(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement | null, car: RaceCar, point: RacePoint, size: number, rotation = 0) {
  const { x, y, vx, vy } = point;
  const direction = vx < 0 ? -1 : 1;
  const lean = Math.abs(vy) > Math.abs(vx) * .43 ? Math.sign(vy * direction) : 0;
  const color = colors[car.index % colors.length];
  if (sprite) {
    const column = (direction === 1 ? 0 : 3) + lean + 1;
    const sx = column * spriteCell;
    const sy = car.vehicle * spriteCell;
    if (rotation) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rotation);
    }
    const left = (rotation ? 0 : x) - size / 2;
    const top = (rotation ? 0 : y) - size * spritePivot;
    ctx.drawImage(sprite, sx, sy, spriteCell, spriteCell, left, top, size, size);
    if (rotation) ctx.restore();
  } else {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, size * .13), 0, 2 * Math.PI);
    ctx.fill();
  }
}

function paintDriver(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement | null, driver: Driver, baseSize: number, elapsed: number) {
  const { car, point, ground, jump, rampFall, rotation, effort, finishedFirst, size = baseSize } = driver;
  if (finishedFirst) {
    ctx.save();
    ctx.fillStyle = "#ffd76d50";
    ctx.strokeStyle = "#ffe495";
    ctx.lineWidth = Math.max(1.4, size * .05);
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, size * .58, size * .18, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  if (jump) paintRampMotion(ctx, ground, jump, size);
  if (effort > .025) paintSprintTrail(ctx, point, size, effort, elapsed);
  const pitch = (jump?.pitch ?? 0) * (point.vx < 0 ? -1 : 1);
  paintCar(ctx, sprite, car, point, size, rotation + pitch);
  if (rampFall) paintCrashStars(ctx, point, rampFall, elapsed);
}

export function LuckyRaceTrack({ racers, race, preparing, winner, cameraMode, onSound }: {
  racers: Racer[]; race: TrackRace | null;
  winner: { name: string; turn: number; vehicle?: number; startedAt?: number } | null;
  preparing: boolean;
  cameraMode: RaceCameraMode;
  onSound: (kind: RaceSound) => void;
}) {
  const screen = useRef<HTMLCanvasElement>(null);
  const cameraBackdrop = useRef<HTMLDivElement>(null);
  const mapPanel = useRef<HTMLDivElement>(null);
  const mapScreen = useRef<HTMLCanvasElement>(null);
  const notice = useRef<HTMLDivElement>(null);
  const cameraPreference = useRef(cameraMode);
  const previousCrossings = useRef<{ start: number; cues: RaceCrossing[] } | null>(null);
  const [view, setView] = useState<{
    start: number; seconds: number; leaders: Pick<RaceCar, "index" | "name" | "vehicle">[];
    comment: string | null; light: RaceLight | null; finish: FinishPhase | null;
  } | null>(null);

  useEffect(() => { cameraPreference.current = cameraMode; }, [cameraMode]);

  useEffect(() => {
    const canvas = screen.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const background = cameraBackdrop.current;
    const minimap = mapPanel.current;
    const mapContext = mapScreen.current?.getContext("2d");
    const rampsLayer = document.createElement("canvas");
    const rampsContext = rampsLayer.getContext("2d");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let sprite: HTMLCanvasElement | null = null;
    let active = true;
    const cars = race?.cars ?? raceGrid(racers);
    const previous = previousCrossings.current;
    const crossings = !race ? [] : previous?.start === race.startedAt ? previous.cues
      : raceCrossings(cars, cityCrosswalks, race.durationMs, Math.random, previous?.cues);
    if (race) previousCrossings.current = { start: race.startedAt, cues: crossings };
    const cues = race ? raceTrickSchedule(race.durationMs, cars.length).filter(cue =>
      !crossings.some(crossing => cue.start < crossing.start + crossing.length && crossing.start < cue.start + cue.length)) : [];
    const labelCache = new Map<string, { text: string; width: number }>();
    const labelOffsets: LabelMotion["offsets"] = new Map();
    const slowdowns = new Map<number, RaceSlowdown[]>();
    const soundedRamps = new Set<number>();
    const soundedFalls = new Set<number>();
    const plannedFalls = race ? planRampFalls(cars) : new Map<number, number[]>();
    const activeFalls = new Map<number, { start: number; length: number }>();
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
    let throwPlayed = false;
    let missed = false;
    let sprintPlayed = false;
    let frame = 0;
    let lastFrame = -Infinity;
    let lastUpdate = -Infinity;
    let lastLight: RaceLight | null = null;
    let lastFinish: FinishPhase | null = null;
    let scene: Scene | undefined;
    let camera: CameraAim | undefined;
    let mapArea: LabelArea | undefined;
    let ratio = 1;

    const paint = (now: number) => {
      if (!scene) return;
      const sinceStart = race ? now - race.startedAt : 0;
      const { elapsed, light } = race ? raceFrameTime(sinceStart) : { elapsed: 0, light: null };
      const fraction = race ? Math.min(1, elapsed / race.durationMs) : 0;
      const sinceFinish = race ? elapsed - race.durationMs : -1;
      const finish: FinishPhase | null = sinceFinish < 0 ? null : sinceFinish < raceFinish.holdMs ? "hold" : "fireworks";
      const coastTime = Math.max(0, Math.min(1, sinceFinish / raceFinish.coastMs));
      const coast = coastTime * (2 - coastTime);
      const progressOf = (car: RaceCar) => progressAt(car, Math.min(elapsed, race?.durationMs ?? elapsed));
      const shouldDraw = lastFinish !== finish || now - lastFrame >= (cars.length > 180 ? 27 : 12);
      if (shouldDraw) {
        const frameElapsed = Math.min(70, now - lastFrame);
        lastFrame = now;
        const size = Math.min(84, Math.max(13, scene.height * .14 / Math.max(1, (cars.length / 12) ** .34)));
        const featuredSize = Math.max(29, size);
        const cue = cues.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const streetCue = crossings.find(({ start, length }) => elapsed >= start && elapsed < start + length);
        const sceneCue = streetCue ?? cue;
        const cueChanged = sceneCue !== lastCue;
        if (cueChanged) {
          lastCue = sceneCue;
          impactPlayed = false;
          throwPlayed = false;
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
        const crossingPoint = crossing && trackAt(scene, crossing.progress, crossingLane(crossing, phase));
        const leads: Lead[] = [];
        const drivers: Driver[] = [];
        for (const car of cars) {
          const progress = progressOf(car);
          const hit = car.index === stunt?.target.index ? motion?.hit
            : car.index === crossing?.target.index ? animalCrash : null;
          const featured = car.index === stunt?.actor.index ? motion?.actor : hit?.point;
          const lane = crossing ? crossingSteer(crossing, car, progress, phase) : car.lane;
          const schedule = plannedFalls.get(car.index);
          const landing = schedule?.[0];
          if (race && landing !== undefined && progress >= landing) {
            schedule?.shift();
            const length = Math.min(1050, race.durationMs * .13, (race.durationMs - elapsed) * .8);
            if (!featured && length >= 145 && progress - landing < .028) {
              activeFalls.set(car.index, { start: elapsed, length });
              const impactLength = length / (1 - rampFallContact);
              slowCar(car, "animal", elapsed - impactLength * rampFallContact, impactLength);
              if (!soundedFalls.has(landing)) {
                soundedFalls.add(landing);
                onSound("bump");
              }
            }
          }
          const fall = activeFalls.get(car.index);
          const fallPhase = fall ? (elapsed - fall.start) / fall.length : 1;
          if (fall && fallPhase >= 1) activeFalls.delete(car.index);
          const impact = rampFallContact + (1 - rampFallContact) * fallPhase;
          const rampCrash = !featured && fallPhase < 1 ? crashCar(scene, car, progress, "animal", impact, size) : null;
          const finishedFirst = finish !== null && car.index === race?.winner;
          const coastDistance = coast * (finishedFirst ? .008 : .004);
          const ground = featured ?? rampCrash?.point ?? trackAt(scene, progress + coastDistance, lane);
          const jump = race && elapsed > 0 ? rampMotion(progress) : null;
          const point = jump?.lift ? { ...ground, y: ground.y - jump.lift * scene.height * rampRise } : ground;
          const effort = !jump && !featured && !rampCrash && progress >= finishStraightStart ? sprintEffort(car, fraction) : 0;
          const driver = { car, point, ground, jump, size: featured ? featuredSize : undefined,
            rotation: hit?.rotation ?? rampCrash?.rotation ?? 0, rampFall: rampCrash?.fall ?? 0, effort, finishedFirst };
          drivers.push(driver);
          if (leads.length < 3 || progress > leads[leads.length - 1].progress) {
            leads.push({ ...driver, progress });
            leads.sort((a, b) => b.progress - a.progress);
            if (leads.length > 3) leads.pop();
          }
        }
        const sprinting = leads.some(lead => lead.effort > .17);
        if (sprinting && !sprintPlayed) {
          sprintPlayed = true;
          onSound("sprint");
        }
        const isFollowing = race && cameraPreference.current === "leaders" && !reducedMotion.matches;
        const aim = isFollowing ? aimRaceCamera(scene, leads.map(leader => leader.point)) : wholeCamera(scene);
        camera = followCamera(scene, camera ?? wholeCamera(scene), aim, frameElapsed);
        const crop = cameraFrame(scene, camera);
        const zoomed = crop.zoom > 1.05;
        const offsetX = -crop.left * crop.zoom;
        const offsetY = -crop.top * crop.zoom;
        if (background) background.style.transform = crop.zoom > 1
          ? "translate3d(" + offsetX + "px, " + offsetY + "px, 0) scale(" + crop.zoom + ")" : "";

        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.clearRect(0, 0, scene.width, scene.height);
        context.setTransform(ratio * crop.zoom, 0, 0, ratio * crop.zoom, offsetX * ratio, offsetY * ratio);
        paintCrosswalks(context, scene);
        if (rampsContext) context.drawImage(rampsLayer, 0, 0, scene.width, scene.height);
        else paintRamps(context, scene);
        paintGate(context, scene);
        const priority = leads.map(({ car }) => car.index);
        if (stunt) priority.unshift(stunt.actor.index, stunt.target.index);
        if (crossing) priority.unshift(crossing.target.index);
        const highlight = cars.length >= crowdedRaceSize && zoomed;
        const front: Driver[] = [];
        const featured: Driver[] = [];
        context.globalAlpha = highlight ? .72 : 1;
        const labels: PositionedCar[] = [];
        for (const driver of drivers) {
          const point = crop.zoom === 1 ? driver.point : cameraPoint(driver.point, crop);
          const screenSize = (driver.size ?? size) * crop.zoom;
          if (point.x < -screenSize * .4 || point.x > scene.width + screenSize * .4
            || point.y < -screenSize * .22 || point.y > scene.height + screenSize * .48) continue;
          if (driver.size !== undefined) featured.push(driver);
          else if (highlight && priority.includes(driver.car.index)) front.push(driver);
          else paintDriver(context, sprite, driver, size, elapsed);
          labels.push({ ...driver, point, size: screenSize });
        }
        context.globalAlpha = 1;
        for (const driver of front) paintDriver(context, sprite, driver, size, elapsed);
        if (light) paintRacingMarshal(context, scene, light, sinceStart);
        for (const driver of featured) paintDriver(context, sprite, driver, size, elapsed);
        if (crossing && crossingPoint) {
          if (animalCrash) {
            const driver = featured.find(({ car }) => car.index === crossing?.target.index);
            if (driver) paintCrashStars(context, driver.point, animalCrash.fall, elapsed);
          }
          paintCrossing(context, scene, crossing, crossingPoint, phase);
        }
        const leadJump = leads[0]?.jump;
        if (leadJump?.airborne && !soundedRamps.has(leadJump.ramp)) {
          soundedRamps.add(leadJump.ramp);
          onSound("jump");
        }
        if (stunt && isRaceProjectile(stunt.kind) && phase >= .13 && !contact && !throwPlayed) {
          throwPlayed = true;
          onSound("throw");
        }
        if (newImpact && sceneCue) {
          impactPlayed = true;
          onSound(stunt?.missed ? "dodge" : crossing && !animalCrash ? "pedestrian" : sceneCue.kind);
        }
        if (motion && stunt) {
          const actor = featured.find(({ car }) => car.index === stunt.actor.index);
          const target = featured.find(({ car }) => car.index === stunt.target.index);
          const aim = target ? { ...motion.aim, y: motion.aim.y + target.point.y - target.ground.y } : motion.aim;
          paintTrick(context, stunt.kind, actor?.point ?? motion.actor, aim, phase, motion.hit.fall, elapsed, stunt.missed);
        }
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (minimap && minimap.hidden === zoomed) minimap.hidden = !zoomed;
        if (zoomed && minimap && !mapArea) {
          mapArea = { x: minimap.offsetLeft, y: minimap.offsetTop, width: minimap.offsetWidth, height: minimap.offsetHeight };
        }
        const reserved = zoomed && mapArea ? [mapArea] : [];
        if (notice.current) {
          const sceneBox = canvas.getBoundingClientRect();
          const noticeBox = notice.current.getBoundingClientRect();
          reserved.push({ x: noticeBox.left - sceneBox.left, y: noticeBox.top - sceneBox.top,
            width: noticeBox.width, height: noticeBox.height });
        }
        paintDriverLabels(context, scene, labels, size * crop.zoom, priority, labelCache, colors, reserved,
          { now, frameMs: frameElapsed, offsets: labelOffsets });
        if (zoomed && mapContext) paintCameraMap(mapContext, scene,
          drivers.map(({ car, ground }) => ({ car, point: ground })), crop, priority, colors);
        if (race && (lastFinish !== finish || lastLight !== light || cueChanged || newImpact || now - lastUpdate >= 230)) {
          lastUpdate = now;
          lastLight = light;
          lastFinish = finish;
          let comment = null;
          if (finish === "hold" && leads[0]) {
            comment = leads[0].car.name + " cán đích đầu tiên!";
          } else if (crossing) {
            comment = crossingComment(crossing, contact);
          } else if (stunt && contact) {
            comment = stunt.missed ? stunt.target.name + " đánh lái, né món đồ của " + stunt.actor.name + " trong gang tấc!"
              : trickComment(stunt.kind, stunt.actor.name, stunt.target.name);
          } else if (sprinting) {
            comment = "Nước rút về đích!";
          }
          setView({
            start: race.startedAt, seconds: Math.max(0, Math.ceil((race.durationMs - elapsed) / 1000)),
            leaders: leads.map(({ car }) => car),
            comment,
            light,
            finish,
          });
        }
      }
      if (race && sinceFinish < raceFinish.holdMs + raceFinish.fireworksMs) frame = requestAnimationFrame(paint);
    };

    const refresh = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      if (scene?.width !== width || scene?.height !== height) labelOffsets.clear();
      if (camera && scene) camera = { ...camera, x: camera.x * width / scene.width, y: camera.y * height / scene.height };
      ratio = Math.min(window.devicePixelRatio || 1, 2, 2200 / width, 1350 / height);
      scene = { width, height };
      mapArea = undefined;
      labelCache.clear();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      if (rampsContext) {
        rampsLayer.width = canvas.width;
        rampsLayer.height = canvas.height;
        rampsContext.setTransform(ratio, 0, 0, ratio, 0, 0);
        paintRamps(rampsContext, scene);
      }
      cancelAnimationFrame(frame);
      lastFrame = -Infinity;
      paint(performance.now());
    };

    void loadRaceSprites().then(atlas => {
      if (!active || !atlas) return;
      sprite = atlas;
      refresh();
    });
    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    refresh();
    return () => {
      active = false;
      resize.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [racers, race, onSound]);

  const live = view?.start === race?.startedAt ? view : null;
  const seconds = live?.seconds ?? (race?.durationMs ?? 0) / 1000;
  const light = live ? live.light : race || preparing ? "red" : null;
  const waiting = light === "red" || light === "yellow";
  const completedStart = race?.startedAt ?? winner?.startedAt;
  const celebrating = completedStart !== undefined && view?.start === completedStart && view.finish === "fireworks";
  return <div className={styles.raceway}>
    <div className={styles.trackScene} data-crowded={racers.length >= crowdedRaceSize}>
      <div ref={cameraBackdrop} className={styles.cameraBackdrop}>
        <Image src={backdrop} alt="" fill unoptimized priority className={styles.trackBackdrop} />
      </div>
      <canvas ref={screen} className={styles.trackCanvas} aria-hidden="true" />
      <div ref={mapPanel} className={styles.cameraMap} hidden aria-hidden="true">
        <div className={styles.cameraMapBody}>
          <Image src={backdrop} alt="" fill unoptimized loading="eager" className={styles.trackBackdrop} />
          <canvas ref={mapScreen} width={320} height={180} />
        </div>
        <p>Toàn đường đua</p>
      </div>
      {celebrating && <div key={completedStart} className={styles.finishFireworks} aria-hidden="true">
        {fireworkBursts.map(({ position, sparks }, burst) => <div key={burst} className={styles.fireworkBurst} style={position}>
          {sparks.map((style, spark) => <i key={spark} style={style} />)}
        </div>)}
      </div>}
      <div className={styles.winnerAnnouncement} role="status" aria-atomic="true">
        {winner && !race && !preparing && <div ref={notice} className={styles.trackWinner} data-celebrating={celebrating}>
          <span><Trophy size={17} aria-hidden="true" /> Về nhất lượt {winner.turn}</span>
          {winner.vehicle !== undefined && <div role="img" aria-label={raceVehicles[winner.vehicle]}
            className={styles.winnerVehicle} style={raceVehiclePortrait(winner.vehicle)} />}
          <strong>{winner.name}</strong>
        </div>}
      </div>
      {light && <div ref={notice} className={styles.startSignal} data-light={light} role="status">
        <div className={styles.startLights} aria-hidden="true">
          <i className={styles.startRed} /><i className={styles.startYellow} /><i className={styles.startGreen} />
        </div>
        <span>{startCalls[light]}</span>
        {waiting && <small>Xếp chỗ ngẫu nhiên · Cơ hội trúng như nhau</small>}
      </div>}
      {race && !light && live?.comment && <div ref={notice} className={styles.trickCall}
        data-finish={live.finish === "hold"} role={live.finish === "hold" ? "status" : undefined}>
        {live.finish === "hold" && <Flag size={17} aria-hidden="true" />}
        {live.comment}
      </div>}
    </div>
    {race ? <div className={styles.raceStrip}>
      {!waiting && <ol className={styles.leaders} aria-label="Các tay đua đang dẫn đầu">
        {live?.leaders.map(({ index, name, vehicle }) => <li key={index}>
          <span aria-hidden="true">{index + 1}</span>
          <strong title={name + " · " + raceVehicles[vehicle]}>{name}</strong>
        </li>)}
      </ol>}
      <time className={styles.raceClock} dateTime={"PT" + seconds + "S"} aria-label={seconds + " giây còn lại"}>
        {raceClock(seconds)}
      </time>
    </div> : <p className={styles.trackCaption}><Flag size={15} aria-hidden="true" /> Đua phố <span>Vị trí xuất phát được xáo ngẫu nhiên</span></p>}
  </div>;
}
