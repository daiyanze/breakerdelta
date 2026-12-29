import { describe, expect, test } from "bun:test";
import type { Language } from "@bd/contracts";
import { LANGUAGE_TAGS, type ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { prefixOf } from "../core/languages.ts";
import { createSite } from "../core/site.ts";

// An edition's own page and the runs the pages offer as papers. The
// newsstand and its Back issues drawer are on no page for now (owner,
// 2026-12-19): the box's rack and the mosaic's tile name the newest runs.

const busy = createFixtureReadQueries("busy");
const LATEST = "20261119T0500";
const OLDER = "20261119T0200";

const visit = (q: ReadQueries, path: string) =>
  createSite(() => q).fetch(new Request(`http://x${path}`));
const html = async (q: ReadQueries, path: string) => (await visit(q, path)).text();

/** The papers on the mosaic's editions tile, newest first. */
const rack = (page: string) =>
  [...page.matchAll(/<a class="Mosaic-paper" href="([^"]+)" aria-label="([^"]+)">([^<]+)</g)].map(
    ([, href, label, time]) => ({ href, label, time }),
  );

// The stand of editions is gone; the cat alone is back, on the subscribe button's small newsstand (owner, 2026-12-20).
describe("the newsstand of editions is on no page (owner, 2026-12-19)", () => {
  test("not on the latest front page, an edition's page or the back issues, nor with a day in the URL", async () => {
    for (const path of [
      "/",
      `/edition/${LATEST}`,
      `/edition/${OLDER}`,
      `/edition/${OLDER}?day=2026-11-18`,
      "/reports",
      "/zh-hans/",
      `/ja/edition/${OLDER}`,
    ]) {
      const page = await html(busy, path);
      expect({
        path,
        stand: page.includes('class="Newsstand"') || page.includes('class="Newsstand-'),
      }).toEqual({ path, stand: false });
      expect({ path, drawer: page.includes("BackIssues") }).toEqual({ path, drawer: false });
      expect({ path, anchor: page.includes("#newsstand") }).toEqual({ path, anchor: false });
    }
  });
});

describe("an edition has its own URL", () => {
  test("/edition/<slot> is the front page of that run, with the way back", async () => {
    const res = await visit(busy, `/edition/${OLDER}`);
    expect(res.status).toBe(200);
    const page = await res.text();
    expect(page).toContain("<title>The 11:00 edition, Nov 19 · Breaker Delta</title>");
    // The dateline names the edition; under the news, the way back.
    expect(page).toContain('<span class="LandingNameplate-edition">No. 41 11:00 edition</span>');
    expect(page).toContain(
      '<a class="Button" href="/" data-variant="secondary">Back to the latest edition</a>',
    );
    // The whole page is that edition's: its waves, not the latest ones.
    const then = (await busy.edition({ slot: OLDER }))?.ranking.map((r) => r.slug) ?? [];
    const now = (await busy.edition())?.ranking.map((r) => r.slug) ?? [];
    // The modules, then the briefs under them: every wave once.
    const waves = (p: string) =>
      [...p.matchAll(/<a class="FrontSheet-(?:link|row-link)" href="\/topic\/([^"]+)"/g)].map(
        (m) => m[1],
      );
    expect([...waves(page)].sort()).toEqual([...then].sort());
    // The latest edition's own page shows its own.
    const latest = waves(await html(busy, `/edition/${LATEST}`));
    expect(latest).toEqual(waves(await html(busy, "/")));
    expect(latest[0]).toBe(now[0]);
    expect(then).not.toEqual(now);
  });

  test("the way back is not on the latest edition's own page", async () => {
    expect(await html(busy, `/edition/${LATEST}`)).not.toContain("Back to the latest edition");
  });

  test("the front page has no rack of editions (owner, 2026-12-20); its dateline steps to the one before (owner's prototype, 2026-12-28)", async () => {
    expect(rack(await html(busy, `/edition/${LATEST}`))).toEqual([]);
    const front = await html(busy, "/");
    const steps = [
      ...front.matchAll(/<(a|span) class="LandingNameplate-step"([^>]*)>([^<]*)</g),
    ].map((m) => [m[1], m[3], /href="([^"]*)"/.exec(m[2] ?? "")?.[1]]);
    expect(steps).toEqual([
      ["a", "Previous edition", expect.stringMatching(/^\/edition\/\d{8}T\d{4}$/)],
      ["span", "Next edition", undefined],
    ]);
    // From an earlier one, both steps lead somewhere.
    const older = await html(busy, `/edition/${OLDER}`);
    expect(
      older.match(/<a class="LandingNameplate-step" href="\/edition\/\d{8}T\d{4}">/g)?.length,
    ).toBe(2);
  });

  test("the same page in the other languages, for search engines and the menu", async () => {
    const page = await html(busy, `/edition/${OLDER}`);
    for (const lang of ["zh", "ja"]) {
      expect(page).toContain(
        `hreflang="${LANGUAGE_TAGS[lang as Language]}" href="http://x/${prefixOf(lang as Language)}/edition/${OLDER}"`,
      );
    }
    expect(page).toContain(`hreflang="x-default" href="http://x/edition/${OLDER}"`);
  });

  test("a slot with no edition is not found", async () => {
    for (const slot of ["20261119T0000", "nope", "__proto__"]) {
      const res = await visit(busy, `/edition/${slot}`);
      expect({ slot, status: res.status }).toEqual({ slot, status: 404 });
    }
    expect((await visit(createFixtureReadQueries("fresh"), `/edition/${LATEST}`)).status).toBe(404);
  });
});
