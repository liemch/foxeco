import { isRaceProjectile, trickContact, type RaceCar, type RaceTrickKind } from "@/lib/lucky-race";

export type RacePoint = { x: number; y: number; vx: number; vy: number };
export type PositionedCar = { car: RaceCar; point: RacePoint; size?: number };

const trickCalls: Record<RaceTrickKind, (actor: string, target: string) => string> = {
  kick: (actor, target) => actor + " tung cú đạp, " + target + " loạng choạng!",
  bump: (actor, target) => actor + " tông sát sườn, " + target + " mất lái!",
  gift: (actor, target) => actor + " ném quà, " + target + " lọt giữa màn pháo giấy!",
  helmet: (actor, target) => actor + " ném nón, xe của " + target + " nảy lên!",
  sandal: (actor, target) => actor + " quăng dép, " + target + " xoay một vòng và mất đà!",
  pinecone: (actor, target) => actor + " ném quả thông, " + target + " xóc cả xe!",
  water: (actor, target) => actor + " ném bóng nước, " + target + " trượt ngang!",
};

export function trickComment(kind: RaceTrickKind, actor: string, target: string) {
  return trickCalls[kind](actor, target);
}

export function paintSprintTrail(ctx: CanvasRenderingContext2D, point: RacePoint, size: number, effort: number, elapsed: number) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(Math.atan2(point.vy, point.vx));
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(1, size * .026);
  ctx.globalAlpha *= .32 + effort * .57;
  for (const lane of [-1, 0, 1]) {
    const drift = .5 + .5 * Math.sin(elapsed / 50 + lane * 2);
    const rear = -size * (.32 + drift * .13);
    const y = size * (.05 + lane * .12);
    ctx.strokeStyle = lane === 0 ? "#ffce64" : "#f8f4cc";
    ctx.beginPath();
    ctx.moveTo(rear, y);
    ctx.lineTo(rear - size * (.30 + effort * .6 + drift * .2), y);
    ctx.stroke();
  }
  ctx.restore();
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
function spark(ctx: CanvasRenderingContext2D, x: number, y: number, phase: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 1 - phase;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + .21;
    const inner = 3 + phase * 14;
    const outer = inner + 12 - phase * 5;
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
  }
  ctx.stroke();
  ctx.restore();
}

function paintProjectile(ctx: CanvasRenderingContext2D, kind: RaceTrickKind) {
  ctx.strokeStyle = "#382a23";
  ctx.lineWidth = 2;
  if (kind === "helmet") {
    ctx.fillStyle = "#ffb437";
    ctx.beginPath();
    ctx.ellipse(0, -1, 11, 10, -.15, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#274b60";
    ctx.beginPath();
    ctx.roundRect(-1, -4, 11, 8, 3);
    ctx.fill();
    ctx.fillStyle = "#9deaff";
    ctx.fillRect(1, -3, 6, 2);
    ctx.fillStyle = "#f8e4b2";
    ctx.fillRect(-6, 5, 9, 2);
  } else if (kind === "sandal") {
    ctx.fillStyle = "#f19ec8";
    ctx.beginPath();
    ctx.roundRect(-6, -12, 12, 24, [6, 5, 5, 5]);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#653e8b";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(0, -6);
    ctx.lineTo(4, 0);
    ctx.stroke();
  } else if (kind === "water") {
    ctx.fillStyle = "#52c9f3";
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 11, -.25, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c9faff";
    ctx.beginPath();
    ctx.ellipse(-3, -4, 2, 3, .45, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillRect(-3, -12, 5, 3);
  } else if (kind === "pinecone") {
    ctx.fillStyle = "#80502e";
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 12, .15, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#ffc17d";
    ctx.beginPath();
    for (const y of [-6, -1, 4]) {
      ctx.moveTo(-4, y);
      ctx.lineTo(0, y + 2);
      ctx.lineTo(4, y);
    }
    ctx.stroke();
  } else {
    ctx.fillStyle = "#382a23";
    ctx.fillRect(-10, -9, 20, 20);
    ctx.fillStyle = "#f27382";
    ctx.fillRect(-8, -7, 16, 16);
    ctx.fillStyle = "#ffb3ae";
    ctx.fillRect(-9, -8, 18, 5);
    ctx.fillStyle = "#ffe18a";
    ctx.fillRect(-2, -8, 4, 17);
    ctx.fillRect(-8, 0, 16, 3);
    ctx.strokeStyle = "#ffe18a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.quadraticCurveTo(-12, -19, -8, -10);
    ctx.quadraticCurveTo(-5, -6, 0, -8);
    ctx.quadraticCurveTo(12, -19, 8, -10);
    ctx.quadraticCurveTo(5, -6, 0, -8);
    ctx.stroke();
  }
}

export function paintTrick(
  ctx: CanvasRenderingContext2D, kind: RaceTrickKind, actor: RacePoint, target: RacePoint,
  phase: number, fall: number, elapsed: number, missed: boolean,
) {
  const contact = trickContact(kind);
  const landing = missed ? contact + .19 : contact;
  if (isRaceProjectile(kind) && phase < landing) {
    const flight = clamp01((phase - .12) / (landing - .12));
    const gap = Math.hypot(target.x - actor.x, target.y - actor.y);
    const lift = Math.sin(Math.PI * flight) * Math.min(86, 22 + gap * .23);
    ctx.save();
    ctx.translate(actor.x + (target.x - actor.x) * flight,
      actor.y + (target.y - actor.y) * flight - 17 + 10 * flight - lift);
    ctx.rotate(flight * 2 * Math.PI - .17);
    paintProjectile(ctx, kind);
    ctx.restore();
  } else if (kind === "kick" && phase >= .16 && phase <= .60) {
    const reach = Math.sin(Math.PI * clamp01((phase - .16) / .34)) * .92;
    const angle = Math.atan2(target.y - actor.y, target.x - actor.x);
    ctx.save();
    ctx.translate(actor.x + (target.x - actor.x) * reach, actor.y + (target.y - actor.y) * reach - 5);
    ctx.rotate(angle);
    ctx.fillStyle = "#f5a759";
    ctx.strokeStyle = "#45241c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-9, -6, 21, 11, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff0b6";
    ctx.fillRect(-6, 1, 14, 2);
    ctx.restore();
  }
  const impact = (phase - contact) / .30;
  if (!missed && impact >= 0 && impact < 1) {
    spark(ctx, kind === "bump" ? (actor.x + target.x) / 2 : target.x, target.y - 6, impact,
      kind === "water" ? "#a7edff" : kind === "gift" ? "#ffb2df" : "#ffe08b");
    if (kind === "gift" || kind === "water") {
      const colors = kind === "gift" ? ["#ff71a0", "#ffe17b", "#70d2b9"] : ["#6ed9ff", "#b6efff", "#edfaff"];
      ctx.save();
      ctx.globalAlpha = 1 - impact;
      for (let i = 0; i < 12; i++) {
        const angle = i * 2.4;
        const travel = 10 + impact * (20 + i * 2);
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(target.x + Math.cos(angle) * travel, target.y - 13 + Math.sin(angle) * travel * .73,
          3 + i % 3, kind === "gift" ? 3 : 2);
      }
      ctx.restore();
    }
  }
  paintCrashStars(ctx, target, fall, elapsed);
}

export function paintCrashStars(ctx: CanvasRenderingContext2D, target: RacePoint, fall: number, elapsed: number) {
  if (fall > 0) {
    ctx.save();
    ctx.globalAlpha = fall;
    ctx.fillStyle = "#ffdc63";
    ctx.strokeStyle = "#625026";
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) {
      const angle = elapsed / 160 + i * Math.PI * 2 / 3;
      const x = target.x + Math.cos(angle) * 19;
      const y = target.y - 23 + Math.sin(angle) * 7;
      ctx.beginPath();
      ctx.moveTo(x, y - 5);
      ctx.lineTo(x + 2, y - 1);
      ctx.lineTo(x + 6, y);
      ctx.lineTo(x + 2, y + 2);
      ctx.lineTo(x, y + 6);
      ctx.lineTo(x - 2, y + 2);
      ctx.lineTo(x - 6, y);
      ctx.lineTo(x - 2, y - 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}
