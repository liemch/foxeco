"use client";

import { Flag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { lapProgress, luckyRaceMs, luckyRacerImage, raceGrid, type RaceCar, type Racer } from "@/lib/lucky-race";
import styles from "./lucky-draw.module.css";

const colors = ["#ffd087", "#b8e7bb", "#9ccfff", "#ffab97", "#e6bcff", "#fae46f", "#a8e9df"];

type Scene = {
  width: number; height: number; ratio: number;
  cx: number; cy: number; rx: number; ry: number; band: number;
};

function sceneSize(width: number, height: number): Scene {
  const band = Math.min(99, Math.max(38, Math.min(width, height) * .22));
  const pad = Math.min(29, width * .05);
  const ratio = Math.min(window.devicePixelRatio || 1, 2, 1900 / width, 1150 / height);
  return { width, height, ratio, cx: width / 2, cy: height / 2,
    rx: Math.max(25, width / 2 - pad - band / 2),
    ry: Math.max(25, height / 2 - pad - band / 2), band };
}

function paintRoad(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { width, height, cx, cy, rx, ry, band } = scene;
  const lawn = ctx.createLinearGradient(0, 0, width, height);
  lawn.addColorStop(0, "#315847");
  lawn.addColorStop(1, "#1e4438");
  ctx.fillStyle = lawn;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#b8e3ad0d";
  for (let y = 0; y < height; y += 34) ctx.fillRect(0, y, width, 17);

  ctx.save();
  ctx.shadowColor = "#0a211e94";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  ctx.strokeStyle = "#17342c";
  ctx.lineWidth = band + 14;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const road = ctx.createLinearGradient(0, cy - ry, width, cy + ry);
  road.addColorStop(0, "#46534e");
  road.addColorStop(1, "#303e3b");
  ctx.strokeStyle = "#dceabd";
  ctx.lineWidth = band + 5;
  ctx.stroke();
  ctx.strokeStyle = road;
  ctx.lineWidth = band;
  ctx.stroke();

  ctx.setLineDash([6, 12]);
  ctx.strokeStyle = "#d9e8ce67";
  ctx.lineWidth = 1;
  for (const fraction of [-.24, 0, .24]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx + band * fraction, ry + band * fraction, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const tile = band / 8;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#21322c" : "#fff7d8";
      ctx.fillRect(cx + (col - 1) * tile, cy + ry - band / 2 + row * tile, tile, tile);
    }
  }
}

function fitCanvas(canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, scene: Scene) {
  canvas.width = Math.round(scene.width * scene.ratio);
  canvas.height = Math.round(scene.height * scene.ratio);
  context.setTransform(scene.ratio, 0, 0, scene.ratio, 0, 0);
}

function paintCar(
  ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, scene: Scene, car: RaceCar,
  progress: number, size: number, highlighted = false,
) {
  const angle = Math.PI / 2 - progress * 2 * Math.PI;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const lateral = scene.band * .34 * car.lane;
  const x = scene.cx + dx * (scene.rx + lateral);
  const y = scene.cy + dy * (scene.ry + lateral);
  const flip = dy < 0;
  ctx.fillStyle = colors[car.index % colors.length];
  ctx.fillRect(x - size * .24, y + size * .31, size * .48, Math.max(2, size * .07));
  if (!sprite.width) return;
  const spriteWidth = sprite.width / 2;
  const spriteHeight = size * sprite.height / spriteWidth;
  ctx.drawImage(sprite, flip ? spriteWidth : 0, 0, spriteWidth, sprite.height,
    x - size / 2, y - spriteHeight * .58, size, spriteHeight);
  if (highlighted) {
    ctx.font = "700 11px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const label = String(car.index + 1);
    const width = Math.max(19, ctx.measureText(label).width + 9);
    const top = y - spriteHeight * .60 - 10;
    ctx.fillStyle = "#19382e";
    ctx.fillRect(x - width / 2, top - 7, width, 16);
    ctx.fillStyle = colors[car.index % colors.length];
    ctx.fillText(label, x, top + 1);
  }
}

type Race = { startedAt: number; winner: number };
type Lead = { car: RaceCar; progress: number };

export function LuckyRaceTrack({ racers, race }: { racers: Racer[]; race: Race | null }) {
  const screen = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<{ start: number; seconds: number; leaders: Racer[] } | null>(null);

  useEffect(() => {
    const canvas = screen.current;
    const context = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !context) return;
    const surface = document.createElement("canvas");
    const road = surface.getContext("2d");
    if (!road) return;
    const sprite = document.createElement("canvas");
    sprite.width = 0;
    const source = new Image();
    const cars = raceGrid(racers, race?.winner);
    let frame = 0;
    let lastFrame = -Infinity;
    let lastUpdate = -Infinity;
    let scene: Scene | undefined;

    const paint = (now: number) => {
      if (!scene) return;
      const elapsed = race ? Math.max(0, now - race.startedAt) : 0;
      const fraction = Math.min(1, elapsed / luckyRaceMs);
      const shouldDraw = fraction === 1 || now - lastFrame >= (cars.length > 180 ? 27 : 12);
      if (shouldDraw) {
        lastFrame = now;
        context.drawImage(surface, 0, 0, scene.width, scene.height);
        const size = Math.min(51, Math.max(10, scene.band * 1.04 / Math.max(1, (cars.length / 10) ** .33)));
        const leads: Lead[] = [];
        for (const car of cars) {
          const progress = lapProgress(car, fraction);
          paintCar(context, sprite, scene, car, progress, size);
          if (leads.length < 3 || progress > leads[leads.length - 1].progress) {
            leads.push({ car, progress });
            leads.sort((a, b) => b.progress - a.progress);
            if (leads.length > 3) leads.pop();
          }
        }
        if (race && sprite.width) {
          for (let i = leads.length - 1; i >= 0; i--) {
            const { car, progress } = leads[i];
            paintCar(context, sprite, scene, car, progress, Math.max(size, 28), true);
          }
        }
        if (race && (now - lastUpdate >= 230 || fraction === 1)) {
          lastUpdate = now;
          setView({
            start: race.startedAt, seconds: Math.max(0, Math.ceil((luckyRaceMs - elapsed) / 1000)),
            leaders: leads.map(({ car }) => car),
          });
        }
      }
      if (race && fraction < 1) frame = requestAnimationFrame(paint);
    };

    const refresh = () => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      scene = sceneSize(width, height);
      fitCanvas(canvas, context, scene);
      fitCanvas(surface, road, scene);
      paintRoad(road, scene);
      cancelAnimationFrame(frame);
      lastFrame = -Infinity;
      paint(performance.now());
    };

    source.onload = () => {
      const width = 112;
      sprite.width = width * 2;
      sprite.height = Math.round(width * source.naturalHeight / source.naturalWidth);
      const atlas = sprite.getContext("2d");
      if (atlas) {
        atlas.drawImage(source, 0, 0, width, sprite.height);
        atlas.setTransform(-1, 0, 0, 1, sprite.width, 0);
        atlas.drawImage(source, 0, 0, width, sprite.height);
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
  return <div className={styles.raceway}>
    <div className={styles.trackScene}>
      <canvas ref={screen} className={styles.trackCanvas} aria-hidden="true" />
      <div className={styles.trackCenter} aria-hidden="true">
        {race ? <><strong>{live?.seconds ?? Math.ceil(luckyRaceMs / 1000)}</strong><span>giây còn lại</span></>
          : <><Flag size={22} /><strong>1 vòng</strong></>}
      </div>
    </div>
    {race && live?.leaders.length ? <ol className={styles.leaders} aria-label="Các tay đua đang dẫn đầu">
      {live.leaders.map(({ index, name }) => <li key={index}>
        <span aria-hidden="true">{index + 1}</span>
        <strong title={name}>{name}</strong>
      </li>)}
    </ol> : <p className={styles.trackCaption}><Flag size={15} aria-hidden="true" /> Vạch xuất phát và về đích</p>}
  </div>;
}
