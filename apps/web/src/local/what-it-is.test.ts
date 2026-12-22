import { describe, expect, test } from "bun:test";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// #647: the about page says what the site is with its own numbers, so a
// reader, a search engine or an AI answer can quote it on its own.

const site = createSite(() => createFixtureReadQueries("busy"));
const html = async (path: string) =>
  (await site.fetch(new Request(`https://news.example${path}`))).text();

describe("what the site says first (issue 647)", () => {
  test("the about page says what the site is, with its numbers; no masthead has a line under it (owner, 2026-12-19)", async () => {
    expect(await html("/about")).toContain(
      "Breaker Delta reads the places where news starts, every hour. When 3 independent sources pick up the same story, it becomes a wave.",
    );
    expect(await html("/zh-hans/about")).toContain("Breaker Delta 每小时");
    for (const path of ["/", "/zh-hans/", "/edition/20261119T0200", "/tide", "/waves"]) {
      expect({ path, line: (await html(path)).includes("Masthead-tagline") }).toEqual({
        path,
        line: false,
      });
    }
  });
});
