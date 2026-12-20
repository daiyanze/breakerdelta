/** The Database port over `wrangler d1 execute` (ADR 0042). */
import { describe, expect, test } from "bun:test";
import { IMAGE_UPDATE, inline, literal, type Wrangler, wranglerDatabase } from "./wrangler-d1.ts";

/** A wrangler that answers `rows` (or fails with `code`) and records its arguments. */
function fake(rows: Record<string, unknown>[] = [], code = 0, stderr = "") {
  const calls: string[][] = [];
  const wrangler: Wrangler = async (args) => {
    calls.push(args);
    return {
      code,
      stdout: code === 0 ? `noise\n${JSON.stringify([{ results: rows, success: true }])}` : "",
      stderr,
    };
  };
  return { wrangler, calls };
}

describe("literal and inline", () => {
  test("strings are quoted with quotes doubled; numbers, bigints and null as they are", () => {
    expect(literal("it's")).toBe("'it''s'");
    expect(literal("'); DROP TABLE echoes; --")).toBe("'''); DROP TABLE echoes; --'");
    expect(literal(12)).toBe("12");
    expect(literal(1.5)).toBe("1.5");
    expect(literal(7n)).toBe("7");
    expect(literal(null)).toBe("NULL");
    expect(() => literal(Number.NaN)).toThrow();
    expect(() => literal(new Uint8Array([1]))).toThrow();
  });

  test("? and ?N outside quotes take their parameter; a ? inside quotes stays", () => {
    expect(inline("select ? from t where a = ? and b = '?'", ["x", 2])).toBe(
      "select 'x' from t where a = 2 and b = '?'",
    );
    expect(inline('select "a?" from t where a = ?2 or b = ?1', ["one", "two"])).toBe(
      "select \"a?\" from t where a = 'two' or b = 'one'",
    );
    expect(() => inline("select ?", [])).toThrow();
    expect(() => inline("select ?", [1, 2])).toThrow();
    expect(() => inline("select 'open", [])).toThrow();
  });
});

describe("wranglerDatabase", () => {
  test("a read runs on the deployed database, as JSON, and rows come back by position", async () => {
    const w = fake([{ id: "e1", group_id: "g1" }]);
    const db = wranglerDatabase({ database: "bd-content", wrangler: w.wrangler });
    expect(await db.values('select "id", "group_id" from "echoes" where "id" = ?', "e1")).toEqual([
      ["e1", "g1"],
    ]);
    expect(w.calls).toEqual([
      [
        "d1",
        "execute",
        "bd-content",
        "--remote",
        "--json",
        "--yes",
        "--command",
        `select "id", "group_id" from "echoes" where "id" = 'e1'`,
      ],
    ]);
  });

  test("the image update is the only write; anything else is refused before wrangler runs", async () => {
    const w = fake();
    const db = wranglerDatabase({ database: "bd-content", wrangler: w.wrangler, remote: false });
    await db.run(IMAGE_UPDATE, "https://img.test/a.jpg", 1200, 630, "e1");
    expect(w.calls[0]?.[3]).toBe("--local");
    expect(w.calls[0]?.at(-1)).toBe(
      `update "echoes" set "image_url" = 'https://img.test/a.jpg', "image_width" = 1200, "image_height" = 630 where "echoes"."id" = 'e1'`,
    );
    for (const sql of [
      'update "echoes" set "title" = ? where "echoes"."id" = ?',
      "insert into settings (id, json, updated_at) values (?, ?, ?)",
      "delete from echoes",
      "select 1; delete from echoes",
    ]) {
      await expect(db.run(sql, "x", "y", 1)).rejects.toThrow(/refused|parameter|one statement/);
    }
    await expect(
      db.batch([{ sql: IMAGE_UPDATE, params: [null, null, null, "e1"] }]),
    ).rejects.toThrow("refused");
    await expect(db.values('select * from "echoes" join "topics" on 1')).rejects.toThrow("join");
    expect(w.calls.length).toBe(1);
    expect(db.updates()).toBe(1);
  });

  test("a dry run reads but sends no update", async () => {
    const w = fake([{ n: 1 }]);
    const db = wranglerDatabase({ database: "bd-content", wrangler: w.wrangler, dryRun: true });
    await db.first("select 1 as n");
    await db.run(IMAGE_UPDATE, "https://img.test/a.jpg", null, null, "e1");
    expect(w.calls.length).toBe(1);
    expect(db.updates()).toBe(1);
  });

  test("a failed write never shows wrangler's output; a failed read does", async () => {
    const quiet = fake([], 1, "update ... 'https://img.test/a.jpg' failed");
    const db = wranglerDatabase({ database: "bd-content", wrangler: quiet.wrangler });
    const write = await db
      .run(IMAGE_UPDATE, "https://img.test/a.jpg", null, null, "e1")
      .catch((e) => e);
    expect(String(write)).toContain("exit 1");
    expect(String(write)).not.toContain("img.test");
    const read = await db.values("select 1").catch((e) => e);
    expect(String(read)).toContain("failed");
  });
});
