import { describe, expect, test } from "bun:test";
import type { Coverage } from "@bd/contracts";
import type { DataDeskRow } from "@bd/ui/patterns";
import { deskEchoes } from "./data.tsx";

const row = (slug: string) => ({ slug }) as DataDeskRow;
const day = (at: string) => at.slice(0, 10);
const coverage = (echoes: Coverage["echoes"]): Coverage => ({
  from: "2026-11-01",
  to: "2026-11-30",
  echoes,
  truncated: false,
});

describe("the data page's echoes", () => {
  test("names once, then indexes; an echo of an unlisted wave or group is left out", () => {
    const packed = deskEchoes(
      coverage([
        { slug: "b", groupId: "g2", firstSeenAt: "2026-11-19T10:00:00Z" },
        { slug: "a", groupId: "g1", firstSeenAt: "2026-11-19T08:00:00Z" },
        { slug: "a", groupId: "g2", firstSeenAt: "2026-11-18T23:30:00Z" },
        { slug: "gone", groupId: "g1", firstSeenAt: "2026-11-18T23:30:00Z" },
        { slug: "a", groupId: "left", firstSeenAt: "2026-11-18T23:30:00Z" },
      ]),
      [row("a"), row("b")],
      [
        { id: "g1", name: "One" },
        { id: "g2", name: "Two" },
        { id: "g3", name: "Unused" },
      ],
      day,
    );
    expect(packed).toEqual({
      slugs: ["a", "b"],
      groups: [
        { id: "g2", name: "Two" },
        { id: "g1", name: "One" },
      ],
      days: ["2026-11-19", "2026-11-18"],
      rows: [
        [1, 0, Date.parse("2026-11-19T10:00:00Z") / 60_000, 0],
        [0, 1, Date.parse("2026-11-19T08:00:00Z") / 60_000, 0],
        [0, 0, Date.parse("2026-11-18T23:30:00Z") / 60_000, 1],
      ],
    });
  });

  test("no coverage, or none of the listed waves, is no echoes", () => {
    expect(deskEchoes(null, [row("a")], [], day)).toBeUndefined();
    expect(
      deskEchoes(
        coverage([{ slug: "x", groupId: "g1", firstSeenAt: "2026-11-19T10:00:00Z" }]),
        [row("a")],
        [{ id: "g1", name: "One" }],
        day,
      ),
    ).toBeUndefined();
  });
});
