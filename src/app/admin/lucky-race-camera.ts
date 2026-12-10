import type { PositionedCar } from "./lucky-race-effects";

type Point = { x: number; y: number };
type Scene = { width: number; height: number };
export type RaceCameraMode = "leaders" | "whole";
export type CameraAim = Point & { zoom: number };
export type CameraFrame = { left: number; top: number; zoom: number };
export const crowdedRaceSize = 40;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function wholeCamera(scene: Scene): CameraAim {
  return { x: scene.width / 2, y: scene.height / 2, zoom: 1 };
}

export function aimRaceCamera(scene: Scene, leaders: Point[]): CameraAim {
  const first = leaders[0];
  if (!first) return wholeCamera(scene);
  const pack = leaders.filter(point =>
    Math.abs(point.x - first.x) < scene.width * .16 && Math.abs(point.y - first.y) < scene.height * .19);
  const left = Math.min(...pack.map(point => point.x));
  const right = Math.max(...pack.map(point => point.x));
  const top = Math.min(...pack.map(point => point.y));
  const bottom = Math.max(...pack.map(point => point.y));
  const zoom = Math.max(1, Math.min(2.1,
    scene.width / (right - left + Math.max(60, scene.width * .20)),
    scene.height / (bottom - top + Math.max(46, scene.height * .24))));
  return { x: (left + right) / 2, y: (top + bottom) / 2 - scene.height * .035, zoom };
}

export function cameraLabelLimit(entrants: number, width: number, zoomed: boolean) {
  if (entrants < crowdedRaceSize) return undefined;
  if (zoomed) return width < 520 ? 5 : 7;
  return width < 520 ? 7 : 11;
}

export function followCamera(scene: Scene, current: CameraAim, target: CameraAim, elapsed: number): CameraAim {
  const travel = Math.hypot((current.x - target.x) / scene.width, (current.y - target.y) / scene.height);
  const aimZoom = travel > .24 ? Math.min(target.zoom, 1.58) : target.zoom;
  const pan = 1 - Math.exp(-elapsed / 168);
  const zoom = 1 - Math.exp(-elapsed / 200);
  return {
    x: current.x + (target.x - current.x) * pan,
    y: current.y + (target.y - current.y) * pan,
    zoom: current.zoom + (aimZoom - current.zoom) * zoom,
  };
}

export function cameraFrame(scene: Scene, camera: CameraAim): CameraFrame {
  const zoom = camera.zoom < 1.012 ? 1 : camera.zoom;
  const width = scene.width / zoom;
  const height = scene.height / zoom;
  return {
    left: clamp(camera.x - width / 2, 0, scene.width - width),
    top: clamp(camera.y - height / 2, 0, scene.height - height),
    zoom,
  };
}

export function cameraPoint<T extends Point>(point: T, frame: CameraFrame): T {
  return { ...point, x: (point.x - frame.left) * frame.zoom, y: (point.y - frame.top) * frame.zoom };
}
export function paintCameraMap(
  ctx: CanvasRenderingContext2D, scene: Scene, drivers: PositionedCar[], frame: CameraFrame,
  priority: number[], colors: string[],
) {
  const { width, height } = ctx.canvas;
  const sx = width / scene.width;
  const sy = height / scene.height;
  const left = frame.left * sx;
  const top = frame.top * sy;
  const viewWidth = width / frame.zoom;
  const viewHeight = height / frame.zoom;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#13221b66";
  ctx.fillRect(0, 0, width, top);
  ctx.fillRect(0, top + viewHeight, width, height - top - viewHeight);
  ctx.fillRect(0, top, left, viewHeight);
  ctx.fillRect(left + viewWidth, top, width - left - viewWidth, viewHeight);
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = "#ffe6a1";
  ctx.strokeRect(left + 1, top + 1, viewWidth - 2, viewHeight - 2);
  const featured = new Set(priority);
  const dotSize = drivers.length >= crowdedRaceSize ? 2.8 : 4;
  for (const { car, point } of drivers) {
    ctx.fillStyle = colors[car.index % colors.length];
    ctx.fillRect(point.x * sx - dotSize / 2, point.y * sy - dotSize / 2, dotSize, dotSize);
  }
  for (const { car, point } of drivers) {
    if (!featured.has(car.index)) continue;
    const x = point.x * sx;
    const y = point.y * sy;
    ctx.fillStyle = "#1a2c27";
    ctx.fillRect(x - 4.5, y - 4.5, 9, 9);
    ctx.fillStyle = colors[car.index % colors.length];
    ctx.fillRect(x - 3, y - 3, 6, 6);
  }
}
