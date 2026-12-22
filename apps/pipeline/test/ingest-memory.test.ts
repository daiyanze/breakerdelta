/**
 * L49: ingest keeps an item's strings as copies, so a feed body can be
 * collected once parsed. A parser's strings are slices of the body; kept as
 * they are, 150 feeds of about half a megabyte held some 80 MB.
 */
import { describe, expect, test } from "bun:test";
import { own, ownItem } from "../src/core/ingest.ts";
import { parseFeed } from "../src/sources/parse.ts";

/** A feed of 60 items with CDATA text and long descriptions, about half a megabyte. */
function feed(n: number): string {
  let items = "";
  for (let i = 0; i < 60; i++) {
    items +=
      `<item><title><![CDATA[Title ${n}-${i} ${"x".repeat(40)}]]></title>` +
      `<link><![CDATA[https://example.com/${n}/${i}]]></link>` +
      `<description><![CDATA[${"d".repeat(9000)}]]></description></item>`;
  }
  return `<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>${items}</channel></rss>`;
}

const heapMb = () => {
  Bun.gc(true);
  return process.memoryUsage().heapUsed / 1e6;
};

describe("ingest's items share no memory with their bodies (L49)", () => {
  test("a copy is equal to the original", () => {
    expect(own("Ünïcödé 标题 😀")).toBe("Ünïcödé 标题 😀");
    const item = { url: "https://example.com/a", title: "T", publishedAt: 1, heat: null };
    expect(ownItem(item)).toEqual(item);
    expect(ownItem({ ...item, image: "https://example.com/i.png" })).toEqual({
      ...item,
      image: "https://example.com/i.png",
    });
  });

  test("items from 150 feeds (about 80 MB of bodies) keep a few MB, not the bodies", () => {
    const before = heapMb();
    const kept = [];
    for (let n = 0; n < 150; n++) for (const item of parseFeed(feed(n))) kept.push(ownItem(item));
    const grown = heapMb() - before;
    expect(kept.length).toBe(9000);
    expect(grown).toBeLessThan(20);
  });
});
