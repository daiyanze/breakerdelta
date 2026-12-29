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
  companies: [
    { id: "one", name: "One Co", zh: "一号", zhHant: "一號" },
    { id: "two", name: "Two Co" },
  ],
});
const echo = (slug: string, groupId: string, firstSeenAt: string, companies: string[] = []) => ({
  slug,
  groupId,
  firstSeenAt,
  companies,
});

describe("the data page's echoes", () => {
  test("names once, then indexes; an echo of an unlisted wave or group is left out", () => {
    const packed = deskEchoes(
      coverage([
        echo("b", "g2", "2026-11-19T10:00:00Z"),
        echo("a", "g1", "2026-11-19T08:00:00Z"),
        echo("a", "g2", "2026-11-18T23:30:00Z"),
        echo("gone", "g1", "2026-11-18T23:30:00Z"),
        echo("a", "left", "2026-11-18T23:30:00Z"),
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
      companies: [],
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
        coverage([echo("x", "g1", "2026-11-19T10:00:00Z")]),
        [row("a")],
        [{ id: "g1", name: "One" }],
        day,
      ),
    ).toBeUndefined();
  });

  test("the companies an echo names follow its row; a company by the name the page's readers use", () => {
    const pack = (lang?: "zh" | "zh-Hant" | "ja") =>
      deskEchoes(
        coverage([
          echo("a", "g1", "2026-11-19T10:00:00Z", ["two", "one", "unlisted"]),
          echo("a", "g1", "2026-11-19T08:00:00Z"),
        ]),
        [row("a")],
        [{ id: "g1", name: "One" }],
        day,
        lang,
      );
    expect(pack()?.rows.map((r) => r[4])).toEqual([[0, 1], undefined]);
    expect(pack()?.companies).toEqual([
      { id: "two", name: "Two Co" },
      { id: "one", name: "One Co" },
    ]);
    expect(pack("ja")?.companies?.map((c) => c.name)).toEqual(["Two Co", "One Co"]);
    expect(pack("zh")?.companies?.map((c) => c.name)).toEqual(["Two Co", "一号"]);
    expect(pack("zh-Hant")?.companies?.map((c) => c.name)).toEqual(["Two Co", "一號"]);
  });
});
