/**
 * A month as a calendar's rows (the back issues page, `reports.tsx`):
 * weeks from Monday to Sunday, as the weekly report counts them
 * (`ReportPeriodSchema`: a week is named by its Monday). Pure: days are
 * calendar days as text, counted in UTC so no time zone or clock is read.
 */

const DAY_MS = 86_400_000;
const at = (day: string) => Date.parse(`${day}T00:00:00Z`);
const text = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export interface CalendarWeek {
  /** The week's Monday, which may be in the month before. */
  monday: string;
  /** Monday to Sunday; null for a day of another month. */
  days: (string | null)[];
}

/** The Monday of `day`'s week. */
export function mondayOf(day: string): string {
  const ms = at(day);
  // getUTCDay: Sunday is 0.
  const back = (new Date(ms).getUTCDay() + 6) % 7;
  return text(ms - back * DAY_MS);
}

/** The weeks that hold a day of `month` ("2026-12"), oldest first. */
export function monthWeeks(month: string): CalendarWeek[] {
  const weeks: CalendarWeek[] = [];
  for (let ms = at(mondayOf(`${month}-01`)); ; ms += 7 * DAY_MS) {
    const days = Array.from({ length: 7 }, (_, i) => text(ms + i * DAY_MS));
    if (!days.some((d) => d.startsWith(month))) break;
    weeks.push({ monday: text(ms), days: days.map((d) => (d.startsWith(month) ? d : null)) });
  }
  return weeks;
}
