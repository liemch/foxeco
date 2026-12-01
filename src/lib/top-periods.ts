import { currentWeek, timezone, weekLabel } from "./config";
import { roundStatus, type Round } from "./content";

const dates = new Intl.DateTimeFormat("vi-VN", {
  timeZone: timezone, day: "2-digit", month: "2-digit", year: "numeric",
});

export function roundTopKey(round: Pick<Round, "starts_at">) {
  return currentWeek(new Date(round.starts_at));
}

export function topPeriods(rounds: Round[], saved: string[], chosen: string | null, now = new Date()) {
  const schedule = rounds.filter(round => round.pilot_week !== null);
  const byKey = new Map(schedule.map(round => [roundTopKey(round), round]));
  const active = schedule.find(round => roundStatus(round, now) === "open");
  const upcoming = schedule.find(round => roundStatus(round, now) === "upcoming");
  const latest = [...saved, ...schedule.filter(round => roundStatus(round, now) === "ended").map(roundTopKey)].sort().at(-1);
  const keys = [...new Set([...byKey.keys(), ...saved])].sort().reverse();
  const selected = chosen && keys.includes(chosen) ? chosen : null;
  const key = selected ?? (active ? roundTopKey(active) : latest ?? (upcoming ? roundTopKey(upcoming) : null));
  const options = keys.map(value => {
    const round = byKey.get(value);
    const label = round
      ? `Đợt ${round.pilot_week} · ${dates.format(new Date(round.starts_at))} – ${dates.format(new Date(round.ends_at))}`
      : `Lưu trữ · ${weekLabel(value)} · ${value.slice(0, 4)}`;
    return { value, label };
  });
  return { key, options, round: key ? byKey.get(key) : undefined };
}
