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
