/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
// Its styles and their tests: `packages/ui/src/styles/topic-header.test.ts`.
// The click runs here in happy-dom; a browser's clipboard, by
// hand, is `docs/verify-local/features/topic-page.md`.
import { render } from "dicranum";
import { renderDocument } from "../../runtime/index.ts";
import { enterDom, settle } from "../../testing/dom.ts";
import { unmarked } from "../../testing/html.ts";
import CopyLink, { type CopyState, copyText } from "./CopyLink.island.tsx";
import copyLinkStates from "./CopyLink.states.tsx";

const PROPS = { path: "/topic/x", label: "Copy link", copied: "Copied", failed: "Not copied" };
const html = (state?: CopyState) =>
  unmarked(renderDocument(<CopyLink {...PROPS} {...(state === undefined ? {} : { state })} />));

describe("copying", () => {
  test("writes the text and is copied", async () => {
    const written: string[] = [];
    const clipboard = { writeText: async (t: string) => void written.push(t) };
    expect(await copyText("https://x.test/topic/x", () => clipboard)).toBe("copied");
    expect(written).toEqual(["https://x.test/topic/x"]);
  });

  test("a browser with no clipboard, one that refuses, or one that throws: failed", async () => {
    expect(await copyText("x", () => undefined)).toBe("failed");
    const refuses = { writeText: () => Promise.reject(new Error("NotAllowedError")) };
    expect(await copyText("x", () => refuses)).toBe("failed");
    expect(
      await copyText("x", () => {
        throw new Error("SecurityError");
      }),
    ).toBe("failed");
  });
});

/** Renders the island's component, clicks its button, and says what it reads before and after. */
async function click(clipboard: Pick<Clipboard, "writeText"> | undefined) {
  const { root, leave } = enterDom({ navigator: { clipboard } });
  try {
    const stop = render(root, () => CopyLink.component(PROPS));
    const read = () => ({
      reads: [...root.querySelectorAll('[class="CopyLink-text"]')].map((e) => e.textContent),
      status: root.querySelector(".CopyLink-status")?.textContent,
    });
    const before = read();
    root.querySelector("button")?.click();
    await settle();
    const after = read();
    stop();
    return { before, after };
  } finally {
    leave();
  }
}

describe("a click (issue 125)", () => {
  const idle = { reads: ["Copy link"], status: "" };

  test("copies the page's address on the open host, then reads Copied", async () => {
    const written: string[] = [];
    const result = await click({ writeText: async (t) => void written.push(t) });
    expect(written).toEqual(["https://x.test/topic/x"]);
    expect(result).toEqual({ before: idle, after: { reads: ["Copied"], status: "Copied" } });
  });

  test("with no clipboard, reads Not copied", async () => {
    expect(await click(undefined)).toEqual({
      before: idle,
      after: { reads: ["Not copied"], status: "Not copied" },
    });
  });
});

describe("markup", () => {
  test("an island around a secondary button and an empty status", () => {
    expect(html()).toStartWith('<!doctype html><bd-island name="CopyLink" props="');
    expect(html()).toEndWith(
      '><span class="CopyLink"><button type="button" class="Button" data-variant="secondary"><span class="CopyLink-texts"><span class="CopyLink-text">Copy link</span><span class="CopyLink-text CopyLink-other">Copied</span><span class="CopyLink-text CopyLink-other">Not copied</span></span></button><span class="CopyLink-status" role="status"></span></span></bd-island>',
    );
    expect(html("idle")).toContain('role="status"></span>');
  });

  test("after a click: the button reads what happened, and the status says it", () => {
    for (const [state, text] of [
      ["copied", "Copied"],
      ["failed", "Not copied"],
    ] as const) {
      const out = html(state);
      expect(out.match(/<span class="CopyLink-text">([^<]*)</g)).toEqual([
        `<span class="CopyLink-text">${text}<`,
      ]);
      expect(out).toContain(`</button><span class="CopyLink-status" role="status">${text}</span>`);
    }
  });

  test("the catalog states", () => {
    expect(Object.keys(copyLinkStates.states)).toEqual([
      "default",
      "copied",
      "failed",
      "long",
      "code",
      "zh",
      "ja",
    ]);
  });
});
