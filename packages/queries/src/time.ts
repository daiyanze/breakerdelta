const HOUR_MS = 3_600_000;
const formats = new Map<string, Intl.DateTimeFormat>();

function format(timeZone: string): Intl.DateTimeFormat {
  let f = formats.get(timeZone);
  if (f === undefined) {
    f = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formats.set(timeZone, f);
  }
  return f;
}

const pad = (n: number) => String(n).padStart(2, "0");

function wall(ms: number, timeZone: string): number {
  const parts: Record<string, number> = {};
  for (const p of format(timeZone).formatToParts(ms)) parts[p.type] = Number(p.value);
  const { year = 0, month = 1, day = 1, hour = 0, minute = 0, second = 0 } = parts;
  return Date.UTC(year, month - 1, day, hour, minute, second);
}

const wholeSecond = (ms: number) => Math.floor(ms / 1000) * 1000;

const offset = (ms: number, timeZone: string) => wall(ms, timeZone) - wholeSecond(ms);

export function instant(ms: number, timeZone: string): string {
  const minutes = Math.round(offset(ms, timeZone) / 60_000);
  const abs = Math.abs(minutes);
  const local = new Date(wholeSecond(ms) + minutes * 60_000).toISOString().slice(0, 19);
  return `${local}${minutes < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

export const dayOf = (ms: number, timeZone: string): string =>
  new Date(wall(ms, timeZone)).toISOString().slice(0, 10);

export const clockOf = (ms: number, timeZone: string): string =>
  new Date(wall(ms, timeZone)).toISOString().slice(11, 16);

export const addDays = (day: string, n: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * 24 * HOUR_MS).toISOString().slice(0, 10);

export function dayStart(day: string, timeZone: string): number {
  const midnight = Date.parse(`${day}T00:00:00Z`);
  const candidates = [-26, -13, 0, 13, 26]
    .map((h) => midnight - offset(midnight + h * HOUR_MS, timeZone))
    .filter((ms) => dayOf(ms, timeZone) === day)
    .sort((a, b) => a - b);
  const first = candidates.find((ms) => dayOf(ms - 1, timeZone) < day);
  return first ?? candidates[0] ?? midnight;
}

export function dayRange(day: string, timeZone: string): { from: number; to: number } {
  return { from: dayStart(day, timeZone), to: dayStart(addDays(day, 1), timeZone) };
}
