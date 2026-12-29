const DAY_MS = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const text = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export interface CalendarWeek {
  monday: string;
  days: (string | null)[];
}

export function mondayOf(day: string): string {
  const ms = at(day);
  const back = (new Date(ms).getUTCDay() + 6) % 7;
  return text(ms - back * DAY_MS);
}

export function monthWeeks(month: string): CalendarWeek[] {
  const weeks: CalendarWeek[] = [];
  for (let ms = at(mondayOf(`${month}-01`)); ; ms += 7 * DAY_MS) {
    const days = Array.from({ length: 7 }, (_, i) => text(ms + i * DAY_MS));
    if (!days.some((d) => d.startsWith(month))) break;
    weeks.push({ monday: text(ms), days: days.map((d) => (d.startsWith(month) ? d : null)) });
  }
  return weeks;
}
