/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { MASCOT_WIDTH } from "../../tokens/index.ts";
import css from "./Mascot.css" with { type: "text" };
import mascotStates from "./Mascot.states.tsx";
import { BREAKER_POSES, DELTA_POSES, Mascot, type MascotProps } from "./Mascot.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const all = Object.values(mascotStates.states);
const delta = all.filter((p) => p.mascot === "delta");
const breaker = all.filter((p) => p.mascot === "breaker");
const svgs = (props: readonly MascotProps[]) => props.map((p) => body(<Mascot {...p} />));
const classesOf = (html: string) =>
  [...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => (m[1] ?? "").split(" "));
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

describe("the poses", () => {
  test("nine of each, as the README lists them", () => {
    expect(DELTA_POSES).toHaveLength(9);
    expect(BREAKER_POSES).toHaveLength(9);
    expect(all).toHaveLength(18);
  });

  test("each pose is its own drawing", () => {
    const shapes = svgs(all).map((h) => h.slice(h.indexOf(">") + 1));
    expect(new Set(shapes).size).toBe(18);
  });

  test("each pose has the width of its own name, and the stylesheet reads it", () => {
    const names = [
      ...DELTA_POSES.map((p) => `delta-${p}`),
      ...BREAKER_POSES.map((p) => `breaker-${p}`),
    ];
    expect(Object.keys(MASCOT_WIDTH).map(kebab)).toEqual(names);
    for (const name of names) expect(css).toContain(`inline-size: var(--mascot-${name});`);
  });
});

describe("the colours", () => {
  test("pure white is on the gull alone", () => {
    for (const html of svgs(delta)) expect(html).not.toContain("Mascot-fill-white");
    expect(css.match(/var\(--mascot-white\)/g)).toHaveLength(1);
    // The letter is not the gull.
    const letter = body(<Mascot mascot="breaker" pose="letter" />);
    expect(letter).toMatch(/<rect class="Mascot-fill-pale /);
  });

  test("the cat's colour is on the cat alone, the gull's on the gull alone", () => {
    for (const html of svgs(breaker)) expect(html).not.toMatch(/Mascot-(?:fill|stroke)-cat/);
    for (const html of svgs(delta))
      expect(html).not.toMatch(/Mascot-(?:fill|stroke)-(?:line|wing)/);
  });

  test("no line drawn on the page itself is gull-line, which does not show on the dark paper", () => {
    expect(classesOf(body(<Mascot mascot="breaker" pose="far" />))).toEqual([
      "Mascot",
      "Mascot-stroke-ink",
    ]);
    expect(body(<Mascot mascot="breaker" pose="calling" />)).toMatch(
      /class="Mascot-stroke-ink"[^>]* d="M4,34/,
    );
  });

  test("each paint class reads its own variable", () => {
    const variable: Record<string, string> = {
      pink: "mascot-pink",
      white: "mascot-white",
      pale: "paper",
      line: "gull-line",
      wing: "gull-wing",
    };
    const used = new Set(
      svgs(all)
        .flatMap(classesOf)
        .filter((c) => c !== "Mascot"),
    );
    for (const c of used) {
      const [, property = "", name = ""] = /^Mascot-(fill|stroke)-(.+)$/.exec(c) ?? [];
      const rule = new RegExp(`\\.${c} \\{([^}]*)\\}`).exec(css)?.[1]?.replace(/\s+/g, " ").trim();
      const own = `${property}: var(--${variable[name] ?? name});`;
      // `pale` is the light paper in both themes.
      expect(rule).toBe(name === "pale" ? `color-scheme: light; ${own}` : own);
    }
  });

  test("every class has a rule, and nothing is translucent", () => {
    for (const html of svgs(all)) {
      for (const c of classesOf(html)) expect(css).toMatch(new RegExp(`\\.${c}[ :]`));
      expect(html).not.toContain("opacity");
    }
    expect(css).not.toContain("opacity");
  });
});

describe("the markup", () => {
  test("one svg per mascot", () => {
    for (const html of svgs(all)) expect(html.match(/<svg/g)).toHaveLength(1);
  });

  test("nothing moves, whatever the reader's motion setting", () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(rules).not.toMatch(/animation|transition|@keyframes/);
    for (const html of svgs(all)) expect(html).not.toMatch(/<animate|<set\b/);
  });

  test("a label is read out; without one the drawing is hidden", () => {
    const named = body(<Mascot mascot="delta" pose="sitting" label={'Delta the "cat"'} />);
    expect(named).toContain('role="img" aria-label="Delta the &quot;cat&quot;"');
    expect(named).not.toContain("aria-hidden");
    const hidden = body(<Mascot mascot="delta" pose="sitting" />);
    expect(hidden).toContain('aria-hidden="true"');
    expect(hidden).not.toContain("role=");
  });

  test("a pose is one of its own mascot's (compile time)", () => {
    // @ts-expect-error Breaker does not nap.
    const wrong: MascotProps = { mascot: "breaker", pose: "napping" };
    expect(wrong.mascot).toBe("breaker");
  });
});
