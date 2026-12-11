import { trackAt, trackRamps } from "./lucky-race-course";
import type { RacePoint } from "./lucky-race-effects";

type Scene = { width: number; height: number };
export type RampMotion = { ramp: number; lift: number; pitch: number; airborne: boolean; dust: number };
const rampLength = .019;
const flightLength = .033;
const landingLength = .012;

export function rampMotion(progress: number): RampMotion | null {
  for (const ramp of trackRamps) {
    const offset = progress - ramp;
    if (offset < -rampLength || offset >= flightLength + landingLength) continue;
    if (offset < 0) {
      const climb = 1 + offset / rampLength;
      return { ramp, lift: .15 * climb * climb, pitch: -.24 * climb, airborne: false, dust: 0 };
    }
    if (offset < flightLength) {
      const flight = offset / flightLength;
      return { ramp, lift: (.15 + 2.2 * flight) * (1 - flight), pitch: -.24 + .52 * flight, airborne: true, dust: 0 };
    }
    const settle = 1 - (offset - flightLength) / landingLength;
    return { ramp, lift: 0, pitch: .28 * settle * settle, airborne: false, dust: settle };
  }
  return null;
}

export function paintRamps(ctx: CanvasRenderingContext2D, scene: Scene) {
  const rise = scene.height * .014;
  ctx.save();
  ctx.lineWidth = Math.max(.8, scene.height * .003);
  ctx.lineJoin = "round";
  for (const ramp of trackRamps) {
    const entry = ramp - rampLength;
    const left = trackAt(scene, entry, -1.03);
    const right = trackAt(scene, entry, 1.03);
    const lipLeft = trackAt(scene, ramp, -1.03);
    const lipRight = trackAt(scene, ramp, 1.03);
    const gradient = ctx.createLinearGradient((left.x + right.x) / 2, (left.y + right.y) / 2,
      (lipLeft.x + lipRight.x) / 2, (lipLeft.y + lipRight.y) / 2 - rise);
    gradient.addColorStop(0, "#266867");
    gradient.addColorStop(1, "#56a19c");
    ctx.beginPath();
    ctx.moveTo(lipLeft.x, lipLeft.y);
    ctx.lineTo(lipRight.x, lipRight.y);
    ctx.lineTo(lipRight.x, lipRight.y - rise);
    ctx.lineTo(lipLeft.x, lipLeft.y - rise);
    ctx.closePath();
    ctx.fillStyle = "#153633";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.lineTo(lipRight.x, lipRight.y - rise);
    ctx.lineTo(lipLeft.x, lipLeft.y - rise);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.strokeStyle = "#ffc769";
    ctx.stroke();

    ctx.strokeStyle = "#fff2cc";
    for (const row of [.26, .54]) {
      const wing = entry + rampLength * row;
      const point = trackAt(scene, wing + rampLength * .20, 0);
      const a = trackAt(scene, wing, -.51);
      const b = trackAt(scene, wing, .51);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - row * rise);
      ctx.lineTo(point.x, point.y - (row + .20) * rise);
      ctx.lineTo(b.x, b.y - row * rise);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function paintRampMotion(ctx: CanvasRenderingContext2D, ground: RacePoint, jump: RampMotion, size: number) {
  ctx.save();
  if (jump.lift > 0) {
    ctx.fillStyle = "#182622";
    ctx.globalAlpha *= .32 - jump.lift * .18;
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y + size * .07, size * .28, size * .095, 0, 0, 2 * Math.PI);
    ctx.fill();
  } else if (jump.dust > 0) {
    const travel = Math.hypot(ground.vx, ground.vy);
    const back = size * (.20 + (1 - jump.dust) * .23);
    const x = ground.x - ground.vx / travel * back;
    const y = ground.y - ground.vy / travel * back;
    const radius = size * (.065 + (1 - jump.dust) * .05);
    ctx.fillStyle = "#ffe7b7";
    ctx.globalAlpha *= jump.dust * .64;
    for (const fleck of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.arc(x + fleck * radius * 1.6, y + Math.abs(fleck) * radius, radius, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.restore();
}
