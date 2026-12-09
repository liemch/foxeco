import type { RaceCrossing } from "@/lib/lucky-race";
import { cityCrosswalks, trackAt } from "./lucky-race-course";
import type { RacePoint } from "./lucky-race-effects";

type Scene = { width: number; height: number };

export function paintCrosswalks(ctx: CanvasRenderingContext2D, scene: Scene) {
  ctx.save();
  ctx.fillStyle = "#fff4d7c9";
  for (const progress of cityCrosswalks) {
    const center = trackAt(scene, progress, 0);
    const edge = trackAt(scene, progress, 1.15);
    const width = Math.hypot(edge.x - center.x, edge.y - center.y) * 2;
    const stripe = width / 7;
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.rotate(Math.atan2(edge.y - center.y, edge.x - center.x) - Math.PI / 2);
    for (let i = 0; i < 7; i++) {
      ctx.fillRect(-width * .165, -width / 2 + (i + .18) * stripe, width * .33, stripe * .64);
    }
    ctx.restore();
  }
  ctx.restore();
}

function oval(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, stroke = false) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
  ctx.fill();
  if (stroke) ctx.stroke();
}

export function paintCrossing(
  ctx: CanvasRenderingContext2D, scene: Scene, crossing: RaceCrossing, point: RacePoint, phase: number,
) {
  const walking = Math.sin(phase * Math.PI * 10);
  const scale = Math.min(1.6, Math.max(.65, scene.height / 490));
  const edge = trackAt(scene, crossing.progress, -crossing.side);
  const center = trackAt(scene, crossing.progress, 0);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.scale(edge.x >= center.x ? scale : -scale, scale);
  ctx.strokeStyle = "#34243d";
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  oval(ctx, 0, 1, 10, 4, "#1b172c55");
  if (crossing.kind === "pedestrian") {
    ctx.strokeStyle = "#353e63";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-3, -8);
    ctx.lineTo(-3 + walking * 5, 0);
    ctx.moveTo(3, -8);
    ctx.lineTo(3 - walking * 5, 0);
    ctx.stroke();
    ctx.strokeStyle = "#502a43";
    ctx.lineWidth = 1.5;
    oval(ctx, 0, -13, 7, 8, "#e84969", true);
    oval(ctx, -5, -13, 3, 5, "#ffd26b");
    oval(ctx, 1, -23, 7, 6.5, "#ffc496", true);
    oval(ctx, -1, -27, 6, 3.2, "#513042");
    oval(ctx, 4, -23, 1.25, 1.25, "#34243d");
  } else {
    const after = Math.max(0, phase - .46);
    const hop = Math.abs(Math.sin(phase * 5 * Math.PI)) * 3 + Math.sin(Math.PI * Math.min(1, after / .26)) * 10;
    ctx.translate(0, -4 - hop);
    if (crossing.animal === "duck") {
      oval(ctx, -2, -2, 10, 6, "#ffce53", true);
      oval(ctx, -4, -2, 5, 3, "#eba749");
      oval(ctx, 5, -8, 6, 6, "#ffe37c", true);
      oval(ctx, 11, -7, 3.5, 2, "#ef862c");
      oval(ctx, 7, -10, 1.15, 1.15, "#34243d");
    } else {
      ctx.strokeStyle = "#644178";
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(-8, -2);
      ctx.quadraticCurveTo(-18, -2, -13, -10 - walking * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      oval(ctx, -3, -1, 9, 6, "#a67cc6", true);
      ctx.fillStyle = "#ba91db";
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(1, -16);
      ctx.lineTo(6, -12);
      ctx.lineTo(11, -15);
      ctx.lineTo(12, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      oval(ctx, 6, -7, 7, 5.5, "#c39ce0", true);
      oval(ctx, 9, -8, 1.2, 1.2, "#34243d");
    }
  }
  ctx.restore();
}
