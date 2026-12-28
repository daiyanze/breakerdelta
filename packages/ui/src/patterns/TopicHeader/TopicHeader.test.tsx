/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import topicHeaderStates from "./TopicHeader.states.tsx";
import { TopicHeader, type TopicHeaderProps } from "./TopicHeader.tsx";

// Its styles and their tests: `packages/ui/src/styles/topic-header.test.ts`.

const html = (props: TopicHeaderProps) =>
  renderDocument(<TopicHeader {...props} />).replace("<!doctype html>", "");
function state(name: string): TopicHeaderProps {
  const props = topicHeaderStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

describe("the topic header (owner, 2026-12-22)", () => {
  test("a section named by its headline: the page's one h1, in its own language, the summary next", () => {
    const out = html(state("ja"));
    expect(out).toContain('aria-labelledby="topic-title"');
    expect(out).toMatch(
      /<h1 id="topic-title" class="TopicHeader-title" lang="ja">[^<]+<\/h1><p class="TopicHeader-body" lang="ja">/,
    );
    expect(out.match(/<h1/g)).toHaveLength(1);
  });

  test("the image is whole, sends no referrer and is credited under it; without one there is no picture", () => {
    const out = html(state("default"));
    expect(out).toContain('data-picture="true"');
    expect(out).toContain('referrerpolicy="no-referrer"');
    expect(out).toContain(
      '</div><figcaption><a class="TopicHeader-credit" href="https://example.com/board">Image: example.com</a>',
    );
    const plain = html(state("plain"));
    expect(plain).not.toContain("<img");
    expect(plain).not.toContain("data-picture");
  });

  test("with no headline (inside a StorySheet): no h1, the picture first, then the words", () => {
    const { title: _title, ...sheet } = state("default");
    const out = html(sheet);
    expect(out).not.toContain("<h1");
    expect(out).toStartWith(
      '<section class="TopicHeader" aria-labelledby="topic-title" data-picture="true" data-sheet="true">' +
        '<figure class="TopicHeader-picture">',
    );
    expect(out).toContain('</figure><div class="TopicHeader-words">');
    expect(out.match(/<img/g)).toHaveLength(1);
  });

  test("an image whose size is not known has no size", () => {
    const { image } = state("default");
    if (image === undefined) throw new Error("no image");
    const out = html({ ...state("default"), image: { ...image, width: null, height: null } });
    expect(out).not.toMatch(/<img[^>]*(width|height)=/);
  });

  test("lines under the headline, a name in its own language", () => {
    expect(html(state("merged"))).toContain(
      '</h1><p class="TopicHeader-note">Includes “<span lang="ja">創業者 CEO 退任</span>”, merged',
    );
  });

  test("what to know before reading comes before the summary, corrections after it", () => {
    const unverified = html(state("unverified"));
    expect(unverified.indexOf('data-kind="unverified"')).toBeLessThan(
      unverified.indexOf('data-kind="unread"'),
    );
    expect(unverified.indexOf('data-kind="unread"')).toBeLessThan(
      unverified.indexOf("TopicHeader-body"),
    );
    const corrected = html(state("corrected"));
    expect(corrected.indexOf("TopicHeader-correction")).toBeGreaterThan(
      corrected.indexOf("TopicHeader-body"),
    );
  });

  test("the earlier versions are folded, one line a version", () => {
    const out = html(state("corrected"));
    expect(out).toContain('<details class="TopicHeader-earlier"><summary');
    expect(out).toContain(
      '<li>Version 2, Nov 14 at 12:05. <span lang="en">The board\'s letter was published.</span> Corrected once.</li>',
    );
    expect(html(state("open"))).toMatch(/<details [^>]*open/);
    expect(html(state("default"))).not.toContain("<details");
  });

  test("a withdrawn summary, or none yet, leaves a note and nothing that a model wrote", () => {
    for (const name of ["withdrawn", "none"]) {
      const out = html(state(name));
      expect(out).toContain(`<p class="TopicHeader-notice" data-kind="${name}"><strong>`);
      expect(out).not.toContain("TopicHeader-body");
      expect(out).not.toContain("TopicHeader-by");
    }
  });

  test("Save image is a download, there only with a card", () => {
    expect(html(state("save"))).toContain('download="chipmaker-board-founder-ceo-en.png"');
    expect(html(state("default"))).not.toContain("TopicHeader-save");
  });

  test("text is text", () => {
    const out = html({
      ...state("default"),
      title: { lang: "en", text: "<i>x" },
      notes: [["<b>"]],
    });
    expect(out).not.toMatch(/<[ib]>/);
  });
});
