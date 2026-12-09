import type { RaceCar, RaceTrickKind } from "@/lib/lucky-race";

export type RacePoint = { x: number; y: number; vx: number; vy: number };
export type PositionedCar = { car: RaceCar; point: RacePoint };
type Bounds = { width: number; height: number };
type Label = { text: string; width: number };

export const trickNames: Record<RaceTrickKind, string> = {
  kick: "Đạp xe!", bump: "Lủi xe!", gift: "Ném quà!",
};

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export function trickMotion(kind: RaceTrickKind, actor: RacePoint, target: RacePoint, phase: number, size: number) {
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const gap = Math.max(1, Math.hypot(dx, dy));
  const contact = kind === "gift" ? .68 : .43;
  const lunge = kind === "gift" ? 0 : Math.sin(Math.PI * clamp01(phase / .86)) * Math.min(gap * .77, size * .85);
  const recoil = Math.sin(Math.PI * clamp01((phase - contact) / (1 - contact))) * Math.max(10, size * .43);
  return {
    actor: { ...actor, x: actor.x + dx / gap * lunge, y: actor.y + dy / gap * lunge },
    target: { ...target, x: target.x + dx / gap * recoil, y: target.y + dy / gap * recoil - recoil * .19 },
    contact,
  };
}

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

export function paintTrick(
  ctx: CanvasRenderingContext2D, kind: RaceTrickKind, actor: RacePoint, target: RacePoint,
  phase: number, contact: number,
) {
  if (kind === "gift" && phase < contact) {
    const flight = clamp01((phase - .19) / (contact - .19));
    const gap = Math.hypot(target.x - actor.x, target.y - actor.y);
    const lift = Math.sin(Math.PI * flight) * Math.min(78, 24 + gap * .2);
    ctx.save();
    ctx.translate(actor.x + (target.x - actor.x) * flight, actor.y + (target.y - actor.y) * flight - 21 - lift);
    ctx.rotate(flight * 2 * Math.PI - .17);
    ctx.fillStyle = "#2c2229";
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
    ctx.restore();
  } else if (kind === "kick" && phase >= .16 && phase <= .60) {
    const reach = Math.sin(Math.PI * clamp01((phase - .16) / .44)) * .86;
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
  if (phase >= contact) {
    const impact = (phase - contact) / (1 - contact);
    spark(ctx, kind === "bump" ? (actor.x + target.x) / 2 : target.x, target.y - 6, impact,
      kind === "gift" ? "#ffb2df" : kind === "kick" ? "#ffe08b" : "#fcf8c1");
  }
}

type Rect = { x: number; y: number; width: number; height: number };
const labelHeight = 17;

function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.width + 2 && a.x + a.width + 2 > b.x
    && a.y < b.y + b.height + 2 && a.y + a.height + 2 > b.y;
}

export function paintDriverLabels(
  ctx: CanvasRenderingContext2D, scene: Bounds, drivers: PositionedCar[], size: number,
  priority: number[], elapsed: number, cache: Map<string, Label>, colors: string[],
) {
  if (!drivers.length) return;
  const font = scene.width < 460 ? 10 : 12;
  ctx.font = "700 " + font + "px system-ui";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const limit = Math.min(drivers.length, Math.max(16, Math.floor(scene.width / 9)));
  const step = drivers.length > limit ? limit : Math.max(1, Math.floor(limit / 3));
  const first = Math.floor(elapsed / 2200) * step % drivers.length;
  const reservedWidth = Math.min(scene.width * .48, 340);
  const occupied: Rect[] = [{
    x: (scene.width - reservedWidth) / 2, y: scene.height * .47,
    width: reservedWidth, height: scene.height * .205,
  }];
  const featured = new Set(priority);
  const candidates = [
    ...Array.from(featured, index => drivers.find(driver => driver.car.index === index)).filter(driver => driver !== undefined),
    ...Array.from({ length: limit }, (_, offset) => drivers[(first + offset) % drivers.length])
      .filter(driver => !featured.has(driver.car.index)),
  ];
  for (const { car, point } of candidates) {
    let label = cache.get(car.name);
    if (!label) {
      const max = Math.max(46, Math.min(136, scene.width * .21));
      const name = Array.from(car.name);
      const chars = name.slice(0, 35);
      let text = chars.length < name.length ? chars.join("") + "…" : car.name;
      while (chars.length > 1 && ctx.measureText(text).width > max) {
        chars.pop();
        text = chars.join("") + "…";
      }
      label = { text, width: Math.ceil(ctx.measureText(text).width) + 16 };
      cache.set(car.name, label);
    }
    const left = (x: number) => Math.max(3, Math.min(scene.width - label.width - 3, x - label.width / 2));
    const centerY = point.y - size * .51 - labelHeight - 2;
    const slots = [[point.x, centerY], [point.x, centerY - 20],
      [point.x - label.width * .6, centerY], [point.x + label.width * .6, centerY]];
    const box = slots.map(([x, y]) => ({ x: left(x), y, width: label.width, height: labelHeight }))
      .find(rect => rect.y >= 2 && !occupied.some(existing => overlaps(rect, existing)));
    if (!box) continue;
    occupied.push(box);
    ctx.fillStyle = featured.has(car.index) ? "#263322" : "#192b25e8";
    const base = Math.max(box.x + 6, Math.min(box.x + box.width - 6, point.x));
    ctx.beginPath();
    ctx.moveTo(base - 4, box.y + box.height - 1);
    ctx.lineTo(base + 4, box.y + box.height - 1);
    ctx.lineTo(base, box.y + box.height + 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(box.x, box.y, box.width, box.height, 5);
    ctx.fill();
    ctx.fillStyle = colors[car.index % colors.length];
    ctx.beginPath();
    ctx.arc(box.x + 5, box.y + box.height / 2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff4d5";
    ctx.fillText(label.text, box.x + 10, box.y + box.height / 2 + .4);
  }
}
