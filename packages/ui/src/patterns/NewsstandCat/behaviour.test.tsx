/** @jsxImportSource dicra */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { render } from "dicra";
import { enterDom, settle } from "../../testing/dom.ts";
import NewsstandCat from "./NewsstandCat.island.tsx";

// That the cat's clicks and timers work in the browser's order (#118): the
// island's own component in happy-dom, the clock, the timers and the
// reader's motion setting in the test's hands.

const real = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };

let dom: ReturnType<typeof enterDom>;
let clock = 0;
let timers: { at: number; run: () => void; id: number }[] = [];
let reduce = false;

/** More timers than any pass here runs: a cat that sets timers for ever fails by name, not by hanging. */
const ENDLESS = 1_000;

/** Let the clock run `ms` on, each timer at its time. */
async function pass(ms: number): Promise<void> {
  const end = clock + ms;
  for (let ran = 0; ; ran++) {
    if (ran > ENDLESS) throw new Error("the cat never stops setting timers");
    const [next] = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at);
    if (next === undefined) break;
    timers = timers.filter((t) => t !== next);
    clock = Math.max(clock, next.at);
    next.run();
  }
  clock = end;
  await settle();
}

beforeEach(() => {
  timers = [];
  clock = 0;
  reduce = false;
  let id = 0;
  dom = enterDom({
    window: { matchMedia: (q: string) => ({ matches: reduce && q.includes("reduce") }) },
  });
  globalThis.setTimeout = ((run: () => void, ms = 0) => {
    id += 1;
    timers.push({ at: clock + ms, run, id });
    return id;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((which: number) => {
    timers = timers.filter((t) => t.id !== which);
  }) as unknown as typeof clearTimeout;
});

afterEach(() => {
  globalThis.setTimeout = real.setTimeout;
  globalThis.clearTimeout = real.clearTimeout;
  dom.leave();
});

/** The cat on the page: its state, and its clicks. */
async function cat() {
  const stop = render(dom.root, () => NewsstandCat.component({}));
  await settle();
  const box = dom.root.querySelector<HTMLElement>(".NewsstandCat");
  if (box === null) throw new Error("no cat");
  const fire = async (type: string) => {
    box.dispatchEvent(new Event(type, { bubbles: true }));
    await pass(0);
  };
  return {
    state: () => box.getAttribute("data-state"),
    click: () => fire("click"),
    /** What a browser sends for a double click. */
    doubleClick: async () => {
      await fire("click");
      await fire("click");
      await fire("dblclick");
    },
    unmount: stop,
  };
}

test("one click: awake for a moment, then asleep again with no timer left", async () => {
  const c = await cat();
  expect(c.state()).toBe("asleep");
  expect(timers).toEqual([]);
  await c.click();
  expect(c.state()).toBe("awake");
  await pass(1_700);
  expect(c.state()).toBe("awake");
  await pass(200);
  expect(c.state()).toBe("asleep");
  expect(timers).toEqual([]);
});

test("a second click while awake keeps it awake from that click on", async () => {
  const c = await cat();
  await c.click();
  await pass(1_000);
  await c.click();
  await pass(1_000);
  expect(c.state()).toBe("awake");
  await pass(900);
  expect(c.state()).toBe("asleep");
});

test("a double click: away at once, back 5 seconds after it, lying asleep when it has landed", async () => {
  const c = await cat();
  await c.doubleClick();
  expect(c.state()).toBe("away");
  await pass(4_900);
  expect(c.state()).toBe("away");
  await pass(100);
  expect(c.state()).toBe("back");
  await pass(1_100);
  expect(c.state()).toBe("asleep");
  expect(timers).toEqual([]);
});

test("clicks while it is away or coming back change nothing and do not keep it away", async () => {
  const c = await cat();
  await c.doubleClick();
  await pass(2_000);
  await c.doubleClick();
  await c.click();
  await pass(3_000);
  expect(c.state()).toBe("back");
  await c.click();
  await pass(1_100);
  expect(c.state()).toBe("asleep");
});

test("with motion reduced, no click changes anything and no timer is set", async () => {
  reduce = true;
  const c = await cat();
  await c.click();
  await c.doubleClick();
  expect(c.state()).toBe("asleep");
  expect(timers).toEqual([]);
});

test("a page that goes takes the cat's timer with it", async () => {
  const c = await cat();
  await c.doubleClick();
  expect(timers).toHaveLength(1);
  c.unmount();
  expect(timers).toEqual([]);
});
