import { isCrossingCrash, raceLaunch, type CrossingCharacter, type RaceCrossing, type RaceLight } from "@/lib/lucky-race";
import { cityCrosswalks, trackAt } from "./lucky-race-course";
import type { RacePoint } from "./lucky-race-effects";

type Scene = { width: number; height: number };
const streetCalls: Record<CrossingCharacter, string> = {
  shopper: "Có người xách đồ qua đường!",
  courier: "Anh giao hàng đang băng qua!",
  umbrella: "Có người cầm ô chờ qua đường!",
  duck: "Vịt con đang lạch bạch qua đường!",
  cat: "Mèo phóng ra từ vỉa hè!",
  dog: "Chó con mải đuổi theo quả bóng!",
};

export function crossingComment(crossing: RaceCrossing, contact: boolean) {
  if (!contact) return streetCalls[crossing.character];
  if (isCrossingCrash(crossing)) {
    const animal = crossing.character === "dog" ? "Chó con" : "Mèo";
    return animal + " chạy ngang, " + crossing.target.name + " lăn một vòng và hụt đà!";
  }
  if (!crossing.lanes.has(crossing.target.index)) return streetCalls[crossing.character];
  return crossing.target.name + (crossing.character === "duck" ? " lách xe nhường vịt con!" : " đánh lái nhường người qua đường!");
}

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

export function paintRacingMarshal(ctx: CanvasRenderingContext2D, scene: Scene, light: RaceLight, sinceStart: number) {
  const marker = trackAt(scene, .002, 1.80);
  const size = Math.min(1.8, Math.max(.72, scene.height / 410));
  const wave = light === "green" ? -.84 + 1.78 * (1 - Math.cos(sinceStart / raceLaunch.greenMs * Math.PI * 4)) / 2
    : light === "yellow" ? 1.12 - 1.96 * (sinceStart + raceLaunch.yellowMs) / raceLaunch.yellowMs : 1.12;
  ctx.save();
  ctx.translate(marker.x, marker.y);
  ctx.scale(size, size);
  ctx.strokeStyle = "#283448";
  ctx.lineCap = "round";
  oval(ctx, 0, 2, 11, 4, "#19232f60");
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-3, -10);
  ctx.lineTo(-5, 0);
  ctx.moveTo(3, -10);
  ctx.lineTo(5, 0);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  oval(ctx, 0, -15, 7.5, 8.5, "#ef873d", true);
  ctx.fillStyle = "#ffe5a7";
  ctx.fillRect(-6, -16, 12, 3);
  oval(ctx, 0, -25, 6.5, 6.4, "#ffc69b", true);
  oval(ctx, -1, -29, 7, 3.4, "#2e4c66", true);
  oval(ctx, -4, -25, 1.1, 1.1, "#283448");
  ctx.translate(5, -17);
  ctx.rotate(wave);
  ctx.strokeStyle = "#e79b71";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(2, -10);
  ctx.stroke();
  ctx.strokeStyle = "#47382f";
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(2, -7);
  ctx.lineTo(2, -32);
  ctx.stroke();
  const cell = 6;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      ctx.fillStyle = (row + col) % 2 ? "#172938" : "#fff8dd";
      ctx.fillRect(3 + col * cell, -32 + row * cell, cell, cell);
    }
  }
  ctx.strokeRect(3, -32, 24, 18);
  ctx.restore();
}

export function paintCrossing(
  ctx: CanvasRenderingContext2D, scene: Scene, crossing: RaceCrossing, point: RacePoint, phase: number,
) {
  const walking = Math.sin(phase * Math.PI * (crossing.character === "courier" ? 15 : 10));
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
    const courier = crossing.character === "courier";
    const umbrella = crossing.character === "umbrella";
    ctx.strokeStyle = "#502a43";
    ctx.lineWidth = 1.5;
    oval(ctx, 0, -13, 7, 8, courier ? "#20a79b" : umbrella ? "#7158bf" : "#e84969", true);
    if (courier) {
      ctx.fillStyle = "#ffd468";
      ctx.fillRect(-9, -19, 7, 12);
      ctx.strokeRect(-9, -19, 7, 12);
    } else if (!umbrella) {
      ctx.fillStyle = "#ffe1a3";
      ctx.fillRect(4, -12, 7, 7);
      ctx.strokeRect(4, -12, 7, 7);
    }
    oval(ctx, 1, -23, 7, 6.5, "#ffc496", true);
    oval(ctx, -1, -27, 6, 3.2, courier ? "#167c71" : "#513042");
    oval(ctx, 4, -23, 1.25, 1.25, "#34243d");
    if (umbrella) {
      ctx.beginPath();
      ctx.moveTo(6, -12);
      ctx.lineTo(6, -32);
      ctx.stroke();
      ctx.fillStyle = "#ffbf58";
      ctx.beginPath();
      ctx.arc(6, -31, 13, Math.PI, 2 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    const after = Math.max(0, phase - .46);
    const hop = isCrossingCrash(crossing)
      ? Math.abs(Math.sin(phase * 7 * Math.PI)) * 3 + Math.sin(Math.PI * Math.min(1, after / .26)) * 10
      : walking * 1.25;
    ctx.translate(0, -4 - hop);
    if (crossing.character === "duck") {
      oval(ctx, -2, -2, 10, 6, "#ffce53", true);
      oval(ctx, -4, -2, 5, 3, "#eba749");
      oval(ctx, 5, -8, 6, 6, "#ffe37c", true);
      oval(ctx, 11, -7, 3.5, 2, "#ef862c");
      oval(ctx, 7, -10, 1.15, 1.15, "#34243d");
    } else if (crossing.character === "dog") {
      ctx.strokeStyle = "#85502f";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.quadraticCurveTo(-15, -9, -13, -13 + walking * 2);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      oval(ctx, -2, -2, 9, 5.5, "#eeb66c", true);
      oval(ctx, 6, -7, 6, 6, "#eeb66c", true);
      oval(ctx, 3, -6, 2.8, 5, "#85502f");
      oval(ctx, 11, -5, 3, 2.5, "#ffe4ae");
      oval(ctx, 12, -6, 1.25, 1.25, "#34243d");
      oval(ctx, 8, -9, 1, 1, "#34243d");
      oval(ctx, 18 + phase * 5, 0, 3.4, 3.4, "#fc7e5d", true);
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
