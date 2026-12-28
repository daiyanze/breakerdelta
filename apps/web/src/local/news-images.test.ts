import { describe, expect, test } from "bun:test";
import type { Image, ReadQueries } from "@bd/contracts";
import { createFixtureReadQueries } from "@bd/fixtures";
import { createSite } from "../core/site.ts";

// News images (ADR 0031) as the site serves them, on the busy fixtures with
// images added here: addresses on example hosts, never a real news image.
// The site core cannot import fixtures (check-deps), so they are checked here.

const busy = createFixtureReadQueries("busy");

const imageOf = (slug: string): Image => ({
  url: `https://img.example.com/${slug}.jpg`,
  host: "press.example.com",
  echoId: `echo-${slug}`,
  echoUrl: `https://press.example.com/${slug}`,
  width: 1200,
  height: 675,
});

/** The busy set with news images on; every wave but the third has one, and the topic's clippings too. */
function withImages(q: ReadQueries, on = true): ReadQueries {
  return {
    ...q,
    siteMeta: async () => ({ ...(await q.siteMeta()), newsImages: on }),
    edition: async (opts) => {
      const e = await q.edition(opts);
      if (e === null || !on) return e;
      return {
        ...e,
        ranking: e.ranking.map((r, i) => ({ ...r, image: i === 2 ? null : imageOf(r.slug) })),
      };
    },
    topic: async (slug) => {
      const found = await q.topic(slug);
      if (found?.kind !== "topic" || !on) return found;
      const t = found.topic;
      return {
        kind: "topic",
        topic: {
          ...t,
          image: imageOf(t.slug),
          clippings: t.clippings.map((c) => ({ ...c, image: imageOf(`${t.slug}-${c.id}`) })),
        },
      };
    },
  };
}

async function fetchPage(q: ReadQueries, path = "/"): Promise<Response> {
  const res = await createSite(() => q).fetch(new Request(`http://x${path}`));
  expect({ path, status: res.status }).toEqual({ path, status: 200 });
  return res;
}

const EDITION = "/edition/20261119T0200";
const page = async (q: ReadQueries, path = "/") => (await fetchPage(q, path)).text();
const frames = (html: string) => html.match(/<figure class="NewsImage">/g)?.length ?? 0;

describe("news images and the front page (ADR 0031, section 4)", () => {
  test("off: no frame, no picture, and the baseline policy", async () => {
    const res = await fetchPage(withImages(busy, false));
    const html = await res.text();
    expect(html).not.toContain("NewsImage");
    expect(html).not.toContain("WaveArt");
    expect(res.headers.get("content-security-policy")).not.toContain("https:;");
  });

  // The front page (owner, 2026-12-22): the lead and the stories show the
  // wave's image, on the latest front page and on an edition's own page.
  test("on: the lead and the stories carry the wave's image, hotlinked and credited; a wave with none has no picture", async () => {
    const edition = await busy.edition();
    if (edition === null) throw new Error("busy has an edition");
    const [lead, second, third] = edition.ranking;
    if (lead === undefined || second === undefined || third === undefined) {
      throw new Error("busy has three waves");
    }
    for (const path of ["/", EDITION, `/zh-hans${EDITION}`]) {
      const html = await page(withImages(busy), path);
      // No `NewsImage` frame with a drawn picture under it: the sheet has its own.
      expect({ path, frames: frames(html) }).toEqual({ path, frames: 0 });
      expect(html).not.toContain("WaveArt");
    }
    const res = await fetchPage(withImages(busy));
    const html = await res.text();
    // A wave set as a module's own story can; the third wave has no image.
    expect(html.match(/<img class="FrontSheet-image"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(html).toContain(
      `<div class="FrontSheet-frame">` +
        `<img class="FrontSheet-image" src="https://img.example.com/${lead.slug}.jpg" alt width="1200" height="675" ` +
        `loading="eager" decoding="async" referrerpolicy="no-referrer"/></div>`,
    );
    expect(html).toContain(
      `<a class="FrontSheet-credit-link" href="https://press.example.com/${second.slug}">Image: press.example.com</a>`,
    );
    expect(html).not.toContain(`https://img.example.com/${third.slug}.jpg`);
    // The site lets the publishers' images load.
    expect(res.headers.get("content-security-policy")).toContain("https:;");
  });
});

describe("news images on the topic page", () => {
  test("the wave's image beside the summary, hotlinked and credited; off, or with none, no picture", async () => {
    const top = (await busy.edition())?.ranking[0];
    if (top === undefined) throw new Error("no wave");
    const html = await page(withImages(busy), `/topic/${top.slug}`);
    expect(html).toContain(
      `<img class="TopicHeader-image" src="https://img.example.com/${top.slug}.jpg" alt width="1200" height="675" loading="eager" decoding="async" referrerpolicy="no-referrer"/>`,
    );
    expect(html.match(/<img class="TopicHeader-image"/g)).toHaveLength(1);
    expect(html).toContain('<a class="TopicHeader-credit" href="');
    expect(await page(busy, `/topic/${top.slug}`)).not.toContain("TopicHeader-picture");
  });
});

describe("the text pages", () => {
  test("on: the privacy page names the publishers, the terms say how to have an image taken down", async () => {
    expect(await page(withImages(busy), "/privacy")).toContain("News images are loaded straight");
    expect(await page(withImages(busy), "/terms")).toContain('id="band-images"');
    expect(await page(withImages(busy, false), "/privacy")).not.toContain("News images");
    expect(await page(withImages(busy, false), "/terms")).not.toContain('id="band-images"');
  });
});
