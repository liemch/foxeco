export const luckyRacerImage = "/illustrations/minigame/cao-dua-xe.webp";
export const luckyRaceTiming = { defaultSeconds: 30, minSeconds: 5, maxSeconds: 300 } as const;
export const raceLaunch = { readyMs: 3000, yellowMs: 1300, greenMs: 950 } as const;
export const raceFinish = { coastMs: 550, holdMs: 1800, fireworksMs: 620 } as const;
export const raceVehicles = ["Xe đạp", "Xích lô", "Ba gác", "SH", "Wave", "Mô tô", "Vespa"] as const;

export type RaceLight = "red" | "yellow" | "green";

export function raceFrameTime(sinceStart: number): { elapsed: number; light: RaceLight | null } {
  if (sinceStart < -raceLaunch.yellowMs) return { elapsed: 0, light: "red" };
  if (sinceStart < 0) return { elapsed: 0, light: "yellow" };
  return { elapsed: sinceStart, light: sinceStart < raceLaunch.greenMs ? "green" : null };
}

export function raceDuration(value: string) {
  const seconds = Number(value);
  return /^\d+$/.test(value) && seconds >= luckyRaceTiming.minSeconds && seconds <= luckyRaceTiming.maxSeconds
    ? seconds * 1000 : null;
}

export function raceClock(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export type Racer = { name: string; index: number };
type Sprint = { start: number; strength: number; early: boolean; finishGain: number };
export type RaceCar = Racer & { lane: number; pace: number[]; vehicle: number; sprint?: Sprint };
const earlySprintSpan = .66;
const closestRivalFinish = .975;

export function raceGrid(racers: Racer[], winner?: number, random = Math.random): RaceCar[] {
  if (!racers.length) return [];
  const lanes = Math.min(racers.length, Math.max(4, Math.min(14, Math.ceil(Math.sqrt(racers.length * 2)))));
  const rows = Math.ceil(racers.length / lanes);
  const spacing = Math.min(.019, .62 / Math.max(1, rows - 1));
  const startingGrid = Array.from(racers.keys());
  for (let i = startingGrid.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [startingGrid[i], startingGrid[j]] = [startingGrid[j], startingGrid[i]];
  }
  let vehicles: number[] = [];
  const grid: RaceCar[] = racers.map((racer, index) => {
    const place = startingGrid[index];
    if (!vehicles.length) vehicles = Array.from(raceVehicles.keys());
    const [vehicle] = vehicles.splice(Math.floor(random() * vehicles.length), 1);
    const lane = lanes === 1 ? 0 : (place % lanes) / (lanes - 1) * 2 - 1;
    const grid = -.009 - Math.floor(place / lanes) * spacing;
    const middle = grid * .045 + .55 + random() * .13;
    const regularFinish = .938 + random() * .036;
    const finish = racer.index === winner ? 1 : regularFinish;
    return {
      ...racer,
      lane,
      vehicle,
      pace: [
        grid, grid * .34 + .15 + random() * .09, grid * .15 + .33 + random() * .12,
        middle, middle + (regularFinish - middle) * .46, finish,
      ],
    };
  });
  const champion = grid.find(car => car.index === winner);
  if (!champion) return grid;
  const contenders = grid.filter(car => car !== champion)
    .sort((a, b) => b.pace[5] - a.pace[5] || b.pace[4] - a.pace[4]).slice(0, 8)
    .map(car => ({ car, roll: random() })).sort((a, b) => a.roll - b.roll).slice(0, 3);
  for (const [index, { car }] of contenders.entries()) {
    const finish = car.pace[car.pace.length - 1];
    const early = index === 0 || random() < .5;
    const timing = random();
    const strength = random();
    car.sprint = { start: early ? .854 + timing * .026 : .874 + timing * .028,
      strength: .65 + strength * .30, early,
      finishGain: Math.max(0, closestRivalFinish - random() * .009 - finish) };
  }
  champion.sprint = { start: .870 + random() * .026, strength: .86 + random() * .27,
    early: random() < .26, finishGain: 0 };
  return grid;
}

function baseLapProgress(car: RaceCar, fraction: number) {
  const step = Math.max(0, Math.min(1, fraction)) * (car.pace.length - 1);
  const index = Math.min(car.pace.length - 2, Math.floor(step));
  const start = car.pace[index];
  const end = car.pace[index + 1];
  const distance = end - start;
  const previous = index ? start - car.pace[index - 1] : distance;
  const enterSpeed = 2 * previous * distance / (previous + distance);
  // Match speed at each checkpoint and ease into the pace at the finish.
  const next = car.pace[index + 2];
  const exitSpeed = next === undefined ? distance + .55 * (distance - enterSpeed)
    : 2 * distance * (next - end) / (next - start);
  const t = step - index;
  const blend = t * t * (3 - 2 * t);
  return start * (1 - blend) + end * blend + t * (1 - t) * ((1 - t) * enterSpeed - t * exitSpeed);
}

function sprintPhase(sprint: Sprint, fraction: number) {
  return Math.max(0, Math.min(1, (fraction - sprint.start) / (1 - sprint.start)));
}

export function lapProgress(car: RaceCar, fraction: number) {
  const sprint = car.sprint;
  if (!sprint || fraction <= sprint.start) return baseLapProgress(car, fraction);
  const t = sprintPhase(sprint, fraction);
  const span = sprint.early ? earlySprintSpan : 1;
  const phase = Math.min(1, t / span);
  const bend = phase * (1 - phase);
  // The speed adjustment fades in and out, including as the car reaches the gate.
  const paced = t + (sprint.early ? 1 : -1) * sprint.strength * span * bend * bend;
  return baseLapProgress(car, sprint.start + (1 - sprint.start) * paced) + sprint.finishGain * ease(t);
}

export function sprintEffort(car: RaceCar, fraction: number) {
  const sprint = car.sprint;
  if (!sprint || fraction <= sprint.start || fraction >= 1) return 0;
  const t = sprintPhase(sprint, fraction);
  const phase = sprint.early ? Math.min(1, t / earlySprintSpan) : t;
  const burst = 2 * phase * (1 - phase) * (sprint.early ? 1 - 2 * phase : 2 * phase - 1);
  return ease(burst * sprint.strength * 4);
}

const trickKinds = ["bump", "kick", "gift", "helmet", "sandal", "pinecone", "water"] as const;
export type RaceTrickKind = typeof trickKinds[number];
export type RaceTrick = { kind: RaceTrickKind; start: number; length: number };
export type CrossingKind = "pedestrian" | "animal";
export type RaceImpactKind = RaceTrickKind | CrossingKind;
const pedestrians = ["shopper", "courier", "umbrella"] as const;
const animals = ["cat", "duck", "dog"] as const;
export type CrossingCharacter = typeof pedestrians[number] | typeof animals[number];
export type RaceCrossing = {
  kind: CrossingKind;
  start: number;
  length: number;
  progress: number;
  side: 1 | -1;
  target: RaceCar;
  character: CrossingCharacter;
  lanes: ReadonlyMap<number, number>;
};

export type RaceSlowdown = { start: number; hold: number; resume: number; strength: number };

export function raceSlowdown(kind: RaceTrickKind | "animal", start: number, length: number): RaceSlowdown {
  const contact = trickContact(kind);
  const tumble = kind === "animal" || kind === "sandal";
  return {
    start: start + length * contact,
    hold: length * (1 - contact) * (tumble ? .86 : .65),
    resume: Math.min(385, length * .24),
    strength: tumble ? .99 : .90,
  };
}

export function raceProgress(car: RaceCar, elapsed: number, duration: number, slowdowns?: RaceSlowdown[], winner = false) {
  if (winner && elapsed >= duration) return 1;
  if (!slowdowns?.length) return lapProgress(car, elapsed / duration);
  let raceTime = elapsed;
  // Apply the newest hit first so recovery from an earlier hit cannot cancel a new brake.
  for (let index = slowdowns.length - 1; index >= 0; index--) {
    const hit = slowdowns[index];
    const spent = raceTime - hit.start;
    if (spent <= 0) continue;
    const braking = Math.min(spent, hit.hold);
    const restarting = Math.max(0, Math.min(spent - hit.hold, hit.resume));
    const delay = hit.strength * (braking + restarting * (1 - restarting / (2 * hit.resume)));
    const upright = hit.start + hit.hold + hit.resume;
    const resting = upright + Math.min(850, duration * .09);
    // A winner gradually regains lost ground after the vehicle is upright.
    const recoverAt = winner ? upright : resting;
    const recoverBy = winner ? Math.min(duration, upright + 6400) : resting + 5600;
    const recoveryWindow = Math.max(0, recoverBy - recoverAt);
    const fullDelay = hit.strength * (hit.hold + hit.resume / 2);
    // Keep late recoveries small enough to catch up without an abrupt surge.
    const recoveryScale = winner && fullDelay > 0 ? Math.min(1, recoveryWindow * .22 / fullDelay) : 1;
    raceTime -= delay * recoveryScale * (1 - ease((raceTime - recoverAt) / Math.max(1, recoveryWindow)));
  }
  return lapProgress(car, raceTime / duration);
}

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
  const { fall } = trickPose(kind, phase);
  const impact = Math.max(0, (phase - trickContact(kind)) / (1 - trickContact(kind)));
  if (kind === "sandal" || kind === "animal") {
    return { fall, rotation: 2 * Math.PI * ease(impact / .85), lift: -fall * .27, slide: 0 };
  }
  if (kind === "water") {
    return { fall, rotation: -fall * 1.02, lift: fall * .07, slide: fall * .55 };
  }
  if (kind === "helmet" || kind === "pinecone") {
    const bounce = Math.sin(Math.PI * ease(impact / .56));
    return { fall, rotation: (kind === "helmet" ? 1.94 : 1.36) * fall, lift: -.38 * bounce, slide: 0 };
  }
  return { fall, rotation: fall * (kind === "gift" ? 1.18 : 1.68), lift: fall * .14, slide: 0 };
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

export function raceTrickPair(cars: RaceCar[], fraction: number, kind: RaceTrickKind, random = Math.random,
  progressOf = (car: RaceCar) => lapProgress(car, fraction)) {
  if (cars.length < 2) return null;
  const ordered = cars.map(car => ({ car, progress: progressOf(car) }))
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

function timeAtProgress(car: RaceCar, progress: number, duration: number, progressOf: ProgressAt) {
  let first = 0;
  let last = duration;
  for (let i = 0; i < 19; i++) {
    const middle = (first + last) / 2;
    if (progressOf(car, middle) < progress) first = middle;
    else last = middle;
  }
  return (first + last) / 2;
}

type ProgressAt = (car: RaceCar, elapsed: number) => number;

export function isCrossingCrash(crossing: Pick<RaceCrossing, "kind" | "character">) {
  return crossing.kind === "animal" && crossing.character !== "duck";
}

export function crossingLane(crossing: RaceCrossing, phase: number) {
  const contact = trickContact(crossing.kind);
  const edge = crossing.side * 1.68;
  const crashes = isCrossingCrash(crossing);
  const middle = crashes ? crossing.target.lane : Math.max(-.45, Math.min(.45, crossing.target.lane));
  const wait = crossing.character === "umbrella" ? .16 : crossing.character === "duck" ? .08 : 0;
  if (phase < contact) return edge + (middle - edge) * ease((phase - wait) / (contact - wait));
  const exit = ease((phase - contact) / (crashes ? .36 : 1 - contact));
  return middle + (-edge - middle) * exit;
}

export function crossingSteer(crossing: RaceCrossing, car: RaceCar, progress: number, phase: number) {
  const safeLane = crossing.lanes.get(car.index);
  if (safeLane === undefined) return car.lane;
  const near = ease(1 - Math.abs(progress - crossing.progress) / .036);
  const present = ease(phase / .19) * (1 - ease((phase - .79) / .21));
  return car.lane + (safeLane - car.lane) * near * present;
}

function crossingLanes(crossing: RaceCrossing, passes: { car: RaceCar; time: number }[]) {
  const lanes = new Map<number, number>();
  for (const { car, time } of passes) {
    const phase = (time - crossing.start) / crossing.length;
    if (phase <= .12 || phase >= .86 || (isCrossingCrash(crossing) && car.index === crossing.target.index)) continue;
    const obstacle = crossingLane(crossing, phase);
    if (Math.abs(obstacle - car.lane) >= .82) continue;
    const direction = car.lane < obstacle ? -.87 : .87;
    const shift = obstacle + direction;
    lanes.set(car.index, shift >= -1.15 && shift <= 1.15 ? shift
      : Math.max(-1.15, Math.min(1.15, obstacle - direction)));
  }
  return lanes;
}

export function alignRaceCrossing(crossing: RaceCrossing, cars: RaceCar[], duration: number, progressOf: ProgressAt) {
  const contact = crossing.start + crossing.length * trickContact(crossing.kind);
  const closest = cars.reduce((best, car) =>
    Math.abs(progressOf(car, contact) - crossing.progress) < Math.abs(progressOf(best, contact) - crossing.progress)
      ? car : best, crossing.target);
  const aligned = { ...crossing, target: closest };
  if (isCrossingCrash(aligned)) aligned.progress = progressOf(closest, contact);
  const start = crossing.start;
  const end = start + crossing.length;
  const passing = cars.filter(car => progressOf(car, start) <= aligned.progress && progressOf(car, end) >= aligned.progress);
  const passes = passing.map(car => ({ car, time: timeAtProgress(car, aligned.progress, duration, progressOf) }));
  return { ...aligned, lanes: crossingLanes(aligned, passes) };
}

export function raceCrossings(cars: RaceCar[], sites: readonly number[], duration: number, random = Math.random,
  recent: readonly Pick<RaceCrossing, "progress" | "character">[] = []): RaceCrossing[] {
  if (!cars.length || !sites.length) return [];
  const kindFirst = random() < .5 ? "pedestrian" : "animal";
  const extra = duration >= 20_000 && random() < .58 ? 1 : 0;
  const count = Math.min(Math.max(2, sites.length), Math.max(2, Math.round(duration / 19_000)) + extra);
  const baseProgress: ProgressAt = (car, elapsed) => lapProgress(car, elapsed / duration);
  const rows = sites.map(progress => ({
    progress, passes: cars.map(car => ({ car, time: timeAtProgress(car, progress, duration, baseProgress) })),
  }));
  const cues: RaceCrossing[] = [];
  for (let slot = 0; slot < count; slot++) {
    const kind = slot === 0 ? kindFirst : slot === 1 ? kindFirst === "animal" ? "pedestrian" : "animal"
      : random() < .5 ? "pedestrian" : "animal";
    const preferredLength = Math.min(1900 + random() * 640, duration * (.19 + random() * .045));
    const contact = trickContact(kind);
    const middle = duration * (.22 + .50 * slot / (count - 1) + (random() - .5) * .10);
    const jitter = Math.min(3800, duration * .10);
    const previous = cues.at(-1);
    const earliest = Math.max(duration * .065, previous ? previous.start + previous.length + duration * .014 : 0);
    const latest = duration * (slot === 0 ? .54 : .88);
    const available = rows.flatMap(row => row.passes.map(pass => {
      const length = Math.min(preferredLength, (pass.time - earliest) / contact, (latest - pass.time) / (1 - contact));
      return { row, pass, length, start: pass.time - contact * length, distance: Math.abs(pass.time - middle) };
    })).filter(entry => entry.length >= Math.min(850, duration * .11))
      .sort((a, b) => a.distance - b.distance);
    if (!available.length) continue;
    const near = available.filter(entry => entry.distance <= available[0].distance + jitter);
    const unused = available.filter(entry => entry.distance <= available[0].distance + jitter * 1.65
      && !cues.some(cue => cue.progress === entry.row.progress));
    const fresh = (unused.length ? unused : near).filter(entry => entry.row.progress !== recent[slot]?.progress);
    const choices = fresh.length ? fresh : unused.length ? unused : near;
    const eligibleSites = [...new Set(choices.map(entry => entry.row.progress))];
    const site = eligibleSites[Math.floor(random() * eligibleSites.length)];
    const passes = choices.filter(entry => entry.row.progress === site);
    const { row, pass, start, length } = passes[Math.floor(random() * passes.length)];
    const characters = kind === "animal" ? animals : pedestrians;
    const unusedActors = characters.filter(character => !cues.some(cue => cue.character === character));
    const freshActors = unusedActors.filter(character => !recent.some(cue => cue.character === character));
    const otherActors = unusedActors.filter(character => character !== recent[slot]?.character);
    const unseen = freshActors.length ? freshActors : otherActors.length ? otherActors : unusedActors.length ? unusedActors
      : characters.filter(character => character !== previous?.character);
    const character = unseen[Math.floor(random() * unseen.length)];
    const crossing: RaceCrossing = {
      kind, start, length, progress: row.progress, target: pass.car, lanes: new Map(),
      side: random() < .5 ? 1 : -1, character,
    };
    cues.push({ ...crossing, lanes: crossingLanes(crossing, row.passes) });
  }
  return cues;
}
