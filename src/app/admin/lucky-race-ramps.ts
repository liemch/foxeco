import { trackAt, trackRamps } from "./lucky-race-course";
import type { RacePoint } from "./lucky-race-effects";

type Scene = { width: number; height: number };
type Point = Pick<RacePoint, "x" | "y">;
export type RampMotion = { ramp: number; lift: number; pitch: number; airborne: boolean; dust: number };
export const rampRise = .020;
const rampLength = .023;
const flightLength = .033;
const landingLength = .012;

export function rampMotion(progress: number): RampMotion | null {
  for (const ramp of trackRamps) {
    const offset = progress - ramp;
    if (offset < -rampLength || offset >= flightLength + landingLength) continue;
    if (offset < 0) {
      const climb = 1 + offset / rampLength;
      return { ramp, lift: climb * climb, pitch: -.24 * climb, airborne: false, dust: 0 };
    }
    if (offset < flightLength) {
      const flight = offset / flightLength;
      return { ramp, lift: (1 + 8.4 * flight) * (1 - flight), pitch: -.24 + .52 * flight, airborne: true, dust: 0 };
    }
    const settle = 1 - (offset - flightLength) / landingLength;
    return { ramp, lift: 0, pitch: .28 * settle * settle, airborne: false, dust: settle };
  }
  return null;
}

export function planRampFalls(cars: readonly { index: number }[], random = Math.random) {
  const falls = new Map<number, number[]>();
  if (cars.length < 2) return falls;
  const count = Math.max(1, Math.round(cars.length * .09));
  for (const ramp of trackRamps) {
    const picked = cars.map(({ index }) => ({ index, roll: random() })).sort((a, b) => a.roll - b.roll).slice(0, count);
    for (const { index } of picked) {
      const landings = falls.get(index) ?? [];
      landings.push(ramp + flightLength);
      falls.set(index, landings);
    }
  }
  return falls;
}

function trace(ctx: CanvasRenderingContext2D, points: readonly Point[]) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
}

function fill(ctx: CanvasRenderingContext2D, points: readonly Point[], color: string | CanvasGradient) {
  trace(ctx, points);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function paintRamps(ctx: CanvasRenderingContext2D, scene: Scene) {
  const rise = scene.height * rampRise;
  ctx.save();
  ctx.lineWidth = Math.max(.7, scene.height * .0018);
  ctx.lineJoin = "round";
  for (const ramp of trackRamps) {
    const entry = ramp - rampLength;
    const ground = (t: number, lane: number) => trackAt(scene, entry + rampLength * t, lane);
    const deck = (t: number, lane: number) => {
      const { x, y } = ground(t, lane);
      return { x, y: y - rise * t * t };
    };
    const across = (t: number, lane = 1.04) => [deck(t, -lane), deck(t, lane)];
    const profile = [0, .28, .54, .78, 1];
    const left = profile.map(t => deck(t, -1.04));
    const right = profile.map(t => deck(t, 1.04));
    const lead = deck(0, 0);
    const lip = deck(1, 0);
    const gradient = ctx.createLinearGradient(lead.x, lead.y, lip.x, lip.y);
    gradient.addColorStop(0, "#30495a");
    gradient.addColorStop(.49, "#536f81");
    gradient.addColorStop(1, "#9ebcc8");

    const shadow = [ground(0, -1.12), ground(1.14, -1.12), ground(1.14, 1.12), ground(0, 1.12)]
      .map(({ x, y }) => ({ x: x + rise * .35, y: y + rise * .37 }));
    fill(ctx, shadow, "#1423328c");
    for (const [lane, edge] of [[-1.04, left], [1.04, right]] as const) {
      fill(ctx, [...edge, ground(1, lane), ground(0, lane)], "#233544");
      for (const t of [.38, .67, .88]) {
        trace(ctx, [deck(t, lane), ground(t - .10, lane)]);
        ctx.strokeStyle = "#647e8e";
        ctx.stroke();
      }
    }
    fill(ctx, [...across(1), ground(1, 1.04), ground(1, -1.04)], "#182a39");
    fill(ctx, [...left, ...right.slice().reverse()], gradient);
    ctx.strokeStyle = "#27404d";
    ctx.stroke();

    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#bddbe0";
      trace(ctx, profile.map(t => deck(t, side * .88)));
      ctx.stroke();
      for (const t of [.13, .29, .45, .61, .77]) {
        trace(ctx, [deck(t, side * .50), deck(t, side * .83)]);
        ctx.strokeStyle = "#d0ebed91";
        ctx.stroke();
      }
      ctx.fillStyle = "#ffd68b";
      for (const t of [.12, .77]) {
        const { x, y } = deck(t, side * .96);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(.75, scene.height * .0018), 0, 2 * Math.PI);
        ctx.fill();
      }
    }

    for (const t of [.24, .50]) {
      trace(ctx, [deck(t, -.33), deck(t + .14, 0), deck(t, .33)]);
      ctx.strokeStyle = "#e6f4f0";
      ctx.stroke();
    }
    fill(ctx, [deck(.88, -1.04), deck(.88, 1.04), deck(1, 1.04), deck(1, -1.04)], "#edac48");
    for (const lane of [-1, -.52, -.04, .44]) {
      fill(ctx, [deck(.88, lane), deck(.88, lane + .22), deck(1, lane + .41), deck(1, lane + .19)], "#233544");
    }
    trace(ctx, across(1));
    ctx.strokeStyle = "#ffdf91";
    ctx.stroke();
  }
  ctx.restore();
}

export function paintRampMotion(ctx: CanvasRenderingContext2D, ground: RacePoint, jump: RampMotion, size: number) {
  ctx.save();
  if (jump.lift > 0) {
    ctx.fillStyle = "#182622";
    ctx.globalAlpha *= .34 - Math.min(.2, jump.lift * .055);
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
