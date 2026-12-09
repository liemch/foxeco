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
export type CrossingKind = "pedestrian" | "animal";
export type RaceImpactKind = RaceTrickKind | CrossingKind;
export type RaceCrossing = {
  kind: CrossingKind;
  start: number;
  length: number;
  progress: number;
  side: 1 | -1;
  target: RaceCar;
  animal: "duck" | "cat";
  lanes: ReadonlyMap<number, number>;
};

export function isRaceProjectile(kind: RaceTrickKind) {
  return kind !== "kick" && kind !== "bump";
}

export function trickContact(kind: RaceImpactKind) {
  if (kind === "animal" || kind === "pedestrian") return .46;
  return isRaceProjectile(kind) ? .44 : .32;
}

function ease(amount: number) {
  const t = Math.max(0, Math.min(1, amount));
  return t * t * (3 - 2 * t);
}

export function trickPose(kind: RaceImpactKind, phase: number) {
  const contact = trickContact(kind);
  const afterHit = (phase - contact) / (1 - contact);
  const recovery = ease((afterHit - .47) / .53);
  const fall = ease(afterHit / .24) * (1 - recovery);
  const lunge = ease(phase / contact) * (1 - ease(afterHit / .55));
  return { fall, recovery, lunge };
}

export function raceHitMotion(kind: RaceTrickKind | "animal", phase: number) {
  const { fall, recovery } = trickPose(kind, phase);
  const impact = Math.max(0, (phase - trickContact(kind)) / (1 - trickContact(kind)));
  if (kind === "sandal" || kind === "animal") {
    return { fall, recovery, rotation: 2 * Math.PI * ease(impact / .85), lift: -fall * .27, slide: 0 };
  }
  if (kind === "water") {
    return { fall, recovery, rotation: -fall * 1.02, lift: fall * .07, slide: fall * .55 };
  }
  if (kind === "helmet" || kind === "pinecone") {
    const bounce = Math.sin(Math.PI * ease(impact / .56));
    return { fall, recovery, rotation: (kind === "helmet" ? 1.94 : 1.36) * fall, lift: -.38 * bounce, slide: 0 };
  }
  return { fall, recovery, rotation: fall * (kind === "gift" ? 1.18 : 1.68), lift: fall * .14, slide: 0 };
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

function timeAtProgress(car: RaceCar, progress: number, duration: number) {
  let first = 0;
  let last = 1;
  for (let i = 0; i < 19; i++) {
    const middle = (first + last) / 2;
    if (lapProgress(car, middle) < progress) first = middle;
    else last = middle;
  }
  return (first + last) / 2 * duration;
}

export function crossingLane(crossing: Pick<RaceCrossing, "kind" | "side" | "target">, phase: number) {
  const contact = trickContact(crossing.kind);
  const edge = crossing.side * 1.68;
  const middle = crossing.kind === "animal" ? crossing.target.lane : Math.max(-.45, Math.min(.45, crossing.target.lane));
  if (phase < contact) return edge + (middle - edge) * ease(phase / contact);
  const exit = ease((phase - contact) / (crossing.kind === "animal" ? .36 : 1 - contact));
  return middle + (-edge - middle) * exit;
}

export function crossingSteer(crossing: RaceCrossing, car: RaceCar, progress: number, phase: number) {
  const safeLane = crossing.lanes.get(car.index);
  if (safeLane === undefined) return car.lane;
  const near = ease(1 - Math.abs(progress - crossing.progress) / .036);
  const present = ease(phase / .19) * (1 - ease((phase - .79) / .21));
  return car.lane + (safeLane - car.lane) * near * present;
}

export function raceCrossings(cars: RaceCar[], sites: readonly number[], duration: number, random = Math.random): RaceCrossing[] {
  if (!cars.length || !sites.length) return [];
  const length = Math.min(2450, duration * .24);
  const kindFirst = random() < .5 ? "pedestrian" : "animal";
  const count = Math.min(sites.length + 1, Math.max(2, Math.round(duration / 18_000)));
  const rows = sites.map(progress => ({
    progress, passes: cars.map(car => ({ car, time: timeAtProgress(car, progress, duration) })),
  }));
  const cues: RaceCrossing[] = [];
  for (let slot = 0; slot < count; slot++) {
    const kind = slot % 2 === 0 ? kindFirst : kindFirst === "animal" ? "pedestrian" : "animal";
    const contact = length * trickContact(kind);
    const middle = duration * (.27 + .39 * slot / (count - 1));
    const jitter = Math.min(2600, duration * .055);
    const previous = cues.at(-1);
    const earliest = Math.max(duration * .065, previous ? previous.start + previous.length + duration * .014 : 0);
    const available = rows.flatMap(row => row.passes.map(pass => ({
      row, pass, start: pass.time - contact, distance: Math.abs(pass.time - middle),
    }))).filter(entry => entry.start >= earliest && entry.start + length <= duration * .88)
      .sort((a, b) => a.distance - b.distance);
    if (!available.length) continue;
    const near = available.filter(entry => entry.distance <= available[0].distance + jitter);
    const alternatives = near.filter(entry => entry.row.progress !== previous?.progress);
    const choices = alternatives.length ? alternatives : near;
    const { row, pass, start } = choices[Math.floor(random() * choices.length)];
    const lanes = new Map<number, number>();
    const crossing: RaceCrossing = {
      kind, start, length, progress: row.progress, target: pass.car, lanes,
      side: random() < .5 ? 1 : -1, animal: random() < .5 ? "cat" : "duck",
    };
    for (const { car, time } of row.passes) {
      const phase = (time - start) / length;
      if (phase <= .12 || phase >= .86 || (kind === "animal" && car.index === pass.car.index)) continue;
      const obstacle = crossingLane(crossing, phase);
      if (Math.abs(obstacle - car.lane) >= .82) continue;
      const shift = obstacle + (car.lane < obstacle ? -.87 : .87);
      lanes.set(car.index, shift >= -1.15 && shift <= 1.15 ? shift
        : Math.max(-1.15, Math.min(1.15, obstacle - (car.lane < obstacle ? -.87 : .87))));
    }
    cues.push(crossing);
  }
  return cues;
}
