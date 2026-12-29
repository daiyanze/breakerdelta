import { describe, expect, test } from "bun:test";
import { BEATS, type Beat } from "./beats.ts";
import { createLanding } from "./landing.ts";
import { REPOSITORY } from "./links.ts";
import { STRINGS } from "./strings/index.ts";
import type { SubscribeAsk, SubscribeOutcome } from "./subscribe.ts";

const first = BEATS[0];
if (first === undefined) throw new Error("no beat");
const NOW = Date.UTC(2031, 5, 1);
const withMail: readonly Beat[] = [{ ...first, mail: true }];
const two: readonly Beat[] = [
  ...withMail,
  {
    ...first,
    slug: "climate",
    origin: "https://climate.example.org",
    name: { en: "Climate", zh: "气候", "zh-Hant": "氣候", ja: "気候" },
    bindings: { site: "CLIMATE_SITE", subscriptions: "CLIMATE_SUBSCRIPTIONS" },
    mail: true,
  },
];

function landingWith(beats: readonly Beat[], outcome: SubscribeOutcome = "sent") {
  const asked: { beat: string; ask: SubscribeAsk }[] = [];
  const landing = createLanding({
    beats,
    boards: async () => null,
    now: () => NOW,
    subscribe: async (beat, ask) => {
      asked.push({ beat: beat.slug, ask });
      return outcome;
    },
  });
  return { landing, asked };
}

const footerOf = (html: string) => html.slice(html.indexOf('<footer class="Footer">'));
/** The front page's coupon, where the form is (owner, 2026-12-27: the footer has none). */
const couponOf = (html: string) => {
  const from = html.indexOf('<aside class="LandingFront-coupon"');
  return html.slice(from, html.indexOf("</aside>", from));
};
const whole = async (beats: readonly Beat[], path: string) =>
  (await landingWith(beats).landing.fetch(new Request(`https://example.org${path}`))).text();
const get = async (beats: readonly Beat[], path: string) =>
  footerOf(
    await (
      await landingWith(beats).landing.fetch(new Request(`https://example.org${path}`))
    ).text(),
  );

function post(
  fields: Record<string, string>,
  headers: Record<string, string> = {},
  path = "/signup",
) {
  return new Request(`https://example.org${path}`, {
    method: "POST",
    body: new URLSearchParams(fields),
    headers,
  });
}

describe("the landing page's footer (issue 487)", () => {
  test("links on the first live beat in the page's language, the docs site, the repository, Privacy and Terms", async () => {
    const html = await get(BEATS, "/zh-hans/");
    for (const section of ["height", "own", "open"]) {
      expect(html).toContain(`href="${first.origin}/zh-hans/about#${section}"`);
    }
    expect(html).toContain(`href="${REPOSITORY}"`);
    expect(html).toContain(`href="https://docs.breakerdelta.com/zh-hans/"`);
    expect(html).toContain(`href="${first.origin}/zh-hans/privacy"`);
    expect(html).toContain(`href="${first.origin}/zh-hans/terms"`);
  });

  test("the bar: the copyright with the year from the clock, then the open-source note", async () => {
    const html = await get(BEATS, "/");
    const year = html.indexOf("© 2031 Breaker Delta");
    expect(year).toBeGreaterThan(-1);
    expect(year).toBeLessThan(html.indexOf(STRINGS.en["footer.open"]));
  });

  test("the footer has no form, with mail on or off (owner, 2026-12-27)", async () => {
    expect(await get(withMail, "/")).not.toContain("SubscribeForm");
    expect(await get(two, "/ja/")).not.toContain("<form");
  });
});

describe("the front page's coupon (owner, 2026-12-28)", () => {
  test("no form when no live beat has mail on: the feed instead; the form with its bot check when one has", async () => {
    const none = await whole(
      BEATS.map((b) => ({ ...b, mail: false })),
      "/",
    );
    expect(none).not.toContain("SubscribeForm");
    expect(couponOf(none)).toContain(STRINGS.en["landing.front.coupon.none"]);
    expect(couponOf(none)).toContain(`href="${first.origin}/feed.xml"`);
    const html = couponOf(await whole(withMail, "/ja/"));
    expect(html).toContain('action="/ja/signup"');
    expect(html).toContain('name="website"');
    expect(html).toContain(`name="since" value="${NOW}"`);
    expect(html).toContain(`href="${first.origin}/ja/privacy"`);
    expect(html).toContain(STRINGS.ja["landing.front.coupon.text"]);
    // Breaker carries the letter on the coupon's corner, not beside the form's label.
    expect(html).not.toContain("SubscribeForm-heading");
    expect(html).toContain('data-mascot="breaker" data-pose="letter"');
  });

  test("the beat choice shows only with two or more live beats with mail on", async () => {
    expect(couponOf(await whole(withMail, "/"))).not.toContain("<select");
    const html = couponOf(await whole(two, "/zh-hans/"));
    expect(html).toContain('name="beat"');
    expect(html).toContain('<option value="ai-tech"');
    expect(html).toContain('<option value="climate"');
    expect(html).toContain(STRINGS.zh["landing.subscribe.beat"]);
  });
});

describe("the subscribe form's post (issue 487)", () => {
  test("is passed to the beat's pipeline with the bot check's fields and the client, in the page's language", async () => {
    const { landing, asked } = landingWith(withMail);
    const res = await landing.fetch(
      post(
        { email: " reader@example.com ", website: "", since: "123" },
        { "cf-connecting-ip": "203.0.113.9" },
        "/zh-hans/signup",
      ),
    );
    expect(res.status).toBe(200);
    expect(asked).toEqual([
      {
        beat: "ai-tech",
        ask: {
          email: " reader@example.com ",
          lang: "zh",
          client: "203.0.113.9",
          trap: "",
          since: 123,
        },
      },
    ]);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
  });

  test("the trap field goes to the pipeline as it came, which decides (the site's bot check)", async () => {
    const { landing, asked } = landingWith(withMail);
    await landing.fetch(
      post({ email: "a@example.com", website: "https://spam.example", since: "x" }),
    );
    expect(asked[0]?.ask.trap).toBe("https://spam.example");
    expect(asked[0]?.ask.since).toBeNull();
  });

  for (const [outcome, status, shows] of [
    ["sent", 200, STRINGS.en["footer.sent.title"]],
    ["invalid", 400, STRINGS.en["footer.invalid"]],
    ["refused", 429, STRINGS.en["footer.failed"]],
    [null, 503, STRINGS.en["footer.failed"]],
  ] as const) {
    test(`a pipeline answer of ${outcome} is the front page with its message, ${status}`, async () => {
      const { landing } = landingWith(withMail, outcome);
      const res = await landing.fetch(
        post({ email: "reader@example.com", website: "", since: "1" }),
      );
      expect(res.status).toBe(status);
      const html = couponOf(await res.text());
      expect(html).toContain(shows);
      expect(html).toContain("reader@example.com");
    });
  }

  test("with two beats, the chosen one gets the post, and it stays chosen", async () => {
    // An answer that keeps the form (a sent answer replaces it).
    const { landing, asked } = landingWith(two, "invalid");
    const res = await landing.fetch(
      post({ email: "a@example.com", website: "", since: "1", beat: "climate" }),
    );
    expect(asked.map((a) => a.beat)).toEqual(["climate"]);
    expect(await res.text()).toContain('<option value="climate" selected>');
  });

  test("a beat the form never offered is refused, and nothing is passed on", async () => {
    const { landing, asked } = landingWith(two);
    const res = await landing.fetch(post({ email: "a@example.com", beat: "nowhere" }));
    expect(res.status).toBe(400);
    expect(asked).toEqual([]);
  });

  test("a post from another site's form is refused", async () => {
    const { landing, asked } = landingWith(withMail);
    const res = await landing.fetch(
      post({ email: "a@example.com" }, { origin: "https://evil.example" }),
    );
    expect(res.status).toBe(403);
    expect(asked).toEqual([]);
  });

  test("the site's old /subscribe still moves to the beat; /signup is not a GET page", async () => {
    const { landing } = landingWith(withMail);
    const moved = await landing.fetch(post({ email: "a@example.com" }, {}, "/subscribe"));
    expect(moved.status).toBe(308);
    expect((await landing.fetch(new Request("https://example.org/signup"))).status).toBe(404);
  });

  test("without a way to the pipeline, could not save (503)", async () => {
    const landing = createLanding({ beats: withMail, boards: async () => null });
    const res = await landing.fetch(post({ email: "a@example.com" }));
    expect(res.status).toBe(503);
  });
});
