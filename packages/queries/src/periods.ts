import type { ReportKind } from "@bd/contracts";
import { addDays } from "./time.ts";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

const real = (day: string) =>
  DAY.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

export function periodOf(kind: ReportKind, day: string): string {
  if (kind === "daily") return day;
  if (kind === "monthly") return day.slice(0, 7);
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -weekday);
}

export function periodDays(
  kind: ReportKind,
  period: string,
): { first: string; next: string } | null {
  if (kind === "monthly") {
    if (!MONTH.test(period)) return null;
    const first = `${period}-01`;
    return { first, next: `${addDays(first, 32).slice(0, 7)}-01` };
  }
  if (!real(period) || periodOf(kind, period) !== period) return null;
  return { first: period, next: addDays(period, kind === "daily" ? 1 : 7) };
}

export function shiftPeriod(kind: ReportKind, period: string, n: number): string {
  if (kind === "daily") return addDays(period, n);
  if (kind === "weekly") return addDays(period, 7 * n);
  const [year, month] = period.split("-").map(Number) as [number, number];
  const index = year * 12 + (month - 1) + n;
  return `${String(Math.floor(index / 12)).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}
