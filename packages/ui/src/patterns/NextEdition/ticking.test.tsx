/** @jsxImportSource dicra */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { render } from "dicra";
import { enterDom, settle } from "../../testing/dom.ts";
import NextEdition, { type NextEditionProps } from "./NextEdition.island.tsx";

// That the countdown goes on counting (#116): the island's own component in
// happy-dom, with the clock and the timers in the test's hands.

const MINUTE = 60_000;
const real = {
  setTimeout: globalThis.setTimeout,
  clearTimeout: globalThis.clearTimeout,
  now: Date.now,
};

let dom: ReturnType<typeof enterDom>;
let clock = 0;
let timers: { at: number; run: () => void; id: number }[] = [];

/** More timers than any pass here runs: a countdown that goes on at once, for ever. */
const ENDLESS = 1_000;

/** Let the clock run `ms` on, each timer at its time. */
async function pass(ms: number): Promise<void> {
  const end = clock + ms;
  for (let ran = 0; ; ran++) {
    if (ran > ENDLESS) throw new Error("the countdown never stops setting timers");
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
  let id = 0;
  dom = enterDom();
  globalThis.setTimeout = ((run: () => void, ms = 0) => {
    id += 1;
    timers.push({ at: clock + ms, run, id });
    return id;
  }) as unknown as typeof setTimeout;
  globalThis.clearTimeout = ((which: number) => {
    timers = timers.filter((t) => t.id !== which);
  }) as unknown as typeof clearTimeout;
  Date.now = () => clock;
});

afterEach(() => {
  globalThis.setTimeout = real.setTimeout;
  globalThis.clearTimeout = real.clearTimeout;
  Date.now = real.now;
  dom.leave();
});

const at = "2026-11-19T15:00:00+09:00";
const props: NextEditionProps = {
  name: "Next edition:",
  at,
  time: "15:00",
  inMinutes: "in {minutes} min",
  inHours: "in {hours} h",
  inHoursMinutes: "in {hours} h {minutes} min",
  due: "due now",
};

test("it starts with the page, changes every minute, is due on time, and stops", async () => {
  clock = Date.parse(at) - 3 * MINUTE + 10_000;
  const { root } = dom;
  const left = () => /15:00 (.*)$/.exec(root.textContent ?? "")?.[1];
  render(root, () => NextEdition.component(props));
  expect(root.textContent).toEndWith("15:00");
  const seen: (string | undefined)[] = [];
  await pass(1_000);
  seen.push(left());
  await pass(50_000);
  seen.push(left());
  for (let i = 0; i < 2; i++) {
    await pass(MINUTE);
    seen.push(left());
  }
  expect(seen).toEqual(["in 3 min", "in 2 min", "in 1 min", "due now"]);
  await pass(60 * MINUTE);
  expect(left()).toBe("due now");
  expect(timers).toEqual([]);
});

test("a page that goes takes its timer with it", async () => {
  clock = Date.parse(at) - 30 * MINUTE;
  const { root } = dom;
  const stop = render(root, () => NextEdition.component(props));
  await pass(1_000);
  expect(timers).toHaveLength(1);
  stop();
  expect(timers).toEqual([]);
});
