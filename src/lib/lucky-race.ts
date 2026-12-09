export const luckyRacerImage = "/illustrations/minigame/cao-dua-xe.webp";
export const luckyRaceTiming = { defaultSeconds: 30, minSeconds: 5, maxSeconds: 300 } as const;

export function raceDuration(value: string) {
  const seconds = Number(value);
  return /^\d+$/.test(value) && seconds >= luckyRaceTiming.minSeconds && seconds <= luckyRaceTiming.maxSeconds
    ? seconds * 1000 : null;
}

export function raceClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export type Racer = { name: string; index: number };
export type RaceCar = Racer & { lane: number; pace: number[] };

export function raceGrid(racers: Racer[], winner?: number): RaceCar[] {
  if (!racers.length) return [];
  const lanes = Math.min(racers.length, Math.max(4, Math.min(14, Math.ceil(Math.sqrt(racers.length)))));
  const rows = Math.ceil(racers.length / lanes);
  const spacing = Math.min(.024, .7 / Math.max(1, rows - 1));
  return racers.map((racer, place) => {
    const lane = lanes === 1 ? 0 : (place % lanes) / (lanes - 1) * 2 - 1;
    const grid = -.009 - Math.floor(place / lanes) * spacing;
    const middle = grid * .08 + .55 + Math.random() * .13;
    const finish = racer.index === winner ? 1 : .953 + Math.random() * .038;
    return {
      ...racer,
      lane,
      pace: [
        grid, grid * .52 + .15 + Math.random() * .09, grid * .24 + .33 + Math.random() * .12,
        middle, middle + (finish - middle) * .46, finish,
      ],
    };
  });
}

export function lapProgress(car: RaceCar, fraction: number) {
  const step = Math.max(0, Math.min(1, fraction)) * (car.pace.length - 1);
  const index = Math.min(car.pace.length - 2, Math.floor(step));
  const start = car.pace[index];
  const end = car.pace[index + 1];
  const distance = end - start;
  const previous = index ? start - car.pace[index - 1] : distance;
  const enterSpeed = 2 * previous * distance / (previous + distance);
  // Match the speed at each checkpoint and accelerate from the last one to the finish.
  const next = car.pace[index + 2];
  const exitSpeed = next === undefined ? 2 * distance - enterSpeed
    : 2 * distance * (next - end) / (next - start);
  const t = step - index;
  const blend = t * t * (3 - 2 * t);
  return start * (1 - blend) + end * blend + t * (1 - t) * ((1 - t) * enterSpeed - t * exitSpeed);
}

const trickKinds = ["bump", "kick", "gift", "helmet", "sandal", "pinecone", "water"] as const;
export type RaceTrickKind = typeof trickKinds[number];
export type RaceTrick = { kind: RaceTrickKind; start: number; length: number };

export function isRaceProjectile(kind: RaceTrickKind) {
  return kind !== "kick" && kind !== "bump";
}

export function trickContact(kind: RaceTrickKind) {
  return isRaceProjectile(kind) ? .44 : .32;
}

function ease(amount: number) {
  const t = Math.max(0, Math.min(1, amount));
  return t * t * (3 - 2 * t);
}

export function trickPose(kind: RaceTrickKind, phase: number) {
  const contact = trickContact(kind);
  const afterHit = (phase - contact) / (1 - contact);
  const recovery = ease((afterHit - .47) / .53);
  const fall = ease(afterHit / .24) * (1 - recovery);
  const lunge = ease(phase / contact) * (1 - ease(afterHit / .55));
  return { fall, recovery, lunge };
}

export function raceTrickSchedule(durationMs: number, entrants: number, random = Math.random): RaceTrick[] {
  if (entrants < 2) return [];
  const count = Math.max(3, Math.round(durationMs / 4200));
  const start = Math.min(1800, durationMs * .08);
  const finish = durationMs - Math.min(6000, durationMs * .14);
  const spacing = (finish - start) / count;
  const length = Math.min(2200, spacing * .79);
  const bumpSlot = Math.floor(random() * Math.min(count, 4));
  let bag: RaceTrickKind[] = trickKinds.filter(kind => kind !== "bump");
  return Array.from({ length: count }, (_, index) => {
    if (!bag.length) bag = [...trickKinds];
    const kind = index === bumpSlot ? "bump" : bag.splice(Math.floor(random() * bag.length), 1)[0];
    return { kind, length, start: start + index * spacing + (spacing - length) * random() };
  });
}

export function raceTrickPair(cars: RaceCar[], fraction: number, kind: RaceTrickKind, random = Math.random) {
  if (cars.length < 2) return null;
  const ordered = cars.map(car => ({ car, progress: lapProgress(car, fraction) }))
    .sort((a, b) => a.progress - b.progress);
  const pairs = ordered.slice(1).map((front, index) => {
    const behind = ordered[index];
    return {
      actor: behind.car, target: front.car,
      gap: front.progress - behind.progress + Math.abs(front.car.lane - behind.car.lane) * .015,
    };
  });
  const reach = isRaceProjectile(kind) ? .068 : .032;
  const close = pairs.filter(pair => pair.gap <= reach);
  if (close.length) {
    const { actor, target } = close[Math.floor(random() * close.length)];
    return { actor, target };
  }
  const closest = pairs.reduce((best, pair) => pair.gap < best.gap ? pair : best);
  return { actor: closest.actor, target: closest.target };
}
