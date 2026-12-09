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
    return {
      ...racer,
      lane,
      pace: [
        grid, grid * .52 + .15 + Math.random() * .09, grid * .24 + .33 + Math.random() * .12,
        grid * .08 + .55 + Math.random() * .15, .76 + Math.random() * .15,
        racer.index === winner ? 1 : .945 + Math.random() * .043,
      ],
    };
  });
}

export function lapProgress(car: RaceCar, fraction: number) {
  const step = Math.max(0, Math.min(1, fraction)) * (car.pace.length - 1);
  const index = Math.min(car.pace.length - 2, Math.floor(step));
  return car.pace[index] + (car.pace[index + 1] - car.pace[index]) * (step - index);
}

const trickOrder = ["kick", "bump", "gift"] as const;
export type RaceTrickKind = typeof trickOrder[number];
export type RaceTrick = { kind: RaceTrickKind; start: number; length: number; number: number };

export function raceTrickSchedule(durationMs: number, entrants: number): RaceTrick[] {
  if (entrants < 2) return [];
  const count = Math.max(3, Math.round(durationMs / 4800));
  const start = Math.min(2400, durationMs * .13);
  const spacing = (durationMs * .93 - start) / count;
  return Array.from({ length: count }, (_, number) => ({
    number,
    kind: trickOrder[number % trickOrder.length],
    start: start + number * spacing,
    length: Math.min(1380, spacing * .85),
  }));
}

export function raceTrickPair(cars: RaceCar[], fraction: number, number: number) {
  if (cars.length < 2) return null;
  const ordered = cars.map(car => ({ car, progress: lapProgress(car, fraction) }))
    .sort((a, b) => a.progress - b.progress);
  const pairs = ordered.slice(1).map((front, index) => {
    const behind = ordered[index];
    return {
      actor: behind.car, target: front.car,
      gap: front.progress - behind.progress + Math.abs(front.car.lane - behind.car.lane) * .015,
    };
  }).sort((a, b) => a.gap - b.gap);
  return pairs[number % Math.min(7, pairs.length)];
}
