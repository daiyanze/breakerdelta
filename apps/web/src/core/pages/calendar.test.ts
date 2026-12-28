import { describe, expect, test } from "bun:test";
import { mondayOf, monthWeeks } from "./calendar.ts";

describe("a month as a calendar's rows", () => {
  test("a day's week is named by its Monday", () => {
    expect(mondayOf("2026-11-19")).toBe("2026-11-16");
    expect(mondayOf("2026-11-16")).toBe("2026-11-16");
    expect(mondayOf("2026-11-22")).toBe("2026-11-16");
    expect(mondayOf("2026-11-01")).toBe("2026-10-26");
  });

  test("weeks from Monday to Sunday, every day of the month once, other months' days empty", () => {
    const weeks = monthWeeks("2026-11");
    expect(weeks.map((w) => w.monday)).toEqual([
      "2026-10-26",
      "2026-11-02",
      "2026-11-09",
      "2026-11-16",
      "2026-11-23",
      "2026-11-30",
    ]);
    expect(weeks[0]?.days).toEqual([null, null, null, null, null, null, "2026-11-01"]);
    expect(weeks.at(-1)?.days).toEqual(["2026-11-30", null, null, null, null, null, null]);
    const days = weeks.flatMap((w) => w.days).filter((d) => d !== null);
    expect(days).toHaveLength(30);
    expect(new Set(days).size).toBe(30);
  });

  test("a month that starts on a Monday, a leap February, a December", () => {
    expect(monthWeeks("2027-02")[0]?.days[0]).toBe("2027-02-01");
    expect(monthWeeks("2027-02")).toHaveLength(4);
    expect(
      monthWeeks("2028-02")
        .flatMap((w) => w.days)
        .filter((d) => d !== null),
    ).toHaveLength(29);
    expect(
      monthWeeks("2026-12")
        .at(-1)
        ?.days.filter((d) => d !== null),
    ).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
  });
});
