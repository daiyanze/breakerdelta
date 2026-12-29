import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SettingsSchema } from "@bd/contracts";
import { GUIDE } from "./generate-content.ts";

const page = readFileSync(join(GUIDE, "en/settings.md"), "utf8");
const listed = [...page.matchAll(/^- `(\w+)` \(default:? ([^)]*)\)/gm)].map((m) => ({
  key: m[1] ?? "",
  value: m[2] ?? "",
}));
const defaults: Record<string, unknown> = SettingsSchema.parse({});

function written(value: unknown): string | null {
  if (value === "" || (Array.isArray(value) && value.length === 0)) return "empty";
  if (["string", "number", "boolean"].includes(typeof value)) return `\`${String(value)}\``;
  if (Array.isArray(value) && value.every((v) => typeof v === "string"))
    return `\`${value.join(", ")}\``;
  return null;
}

describe("the guide's settings page (issue 563)", () => {
  test("lists every setting once, and nothing that is not one", () => {
    const keys = listed.map((l) => l.key);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    expect([...keys].sort()).toEqual(Object.keys(defaults).sort());
  });

  test("the translations list the same settings", () => {
    for (const lang of ["zh", "ja"]) {
      const text = readFileSync(join(GUIDE, `${lang}/settings.md`), "utf8");
      const keys = [...text.matchAll(/^- `(\w+)`/gm)].map((m) => m[1] ?? "");
      expect({ lang, keys: [...keys].sort() }).toEqual({
        lang,
        keys: Object.keys(defaults).sort(),
      });
    }
  });

  test("gives each setting its default", () => {
    for (const { key, value } of listed) {
      const want = written(defaults[key]);
      if (want === null) continue;
      expect({ key, value }).toEqual({ key, value: want });
    }
  });
});
