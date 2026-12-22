/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { type LifeEvent, type LifeStep, WaveLife, type WaveLifeProps } from "./WaveLife.tsx";

// Board 03's topic, its heights read off the board; the other states change
// what the drawing depends on: how many points, how skewed, where the mark is.
const HOUR = 3_600_000;
const START = Date.parse("2026-11-12T18:00:00+09:00");
const iso = (hour: number) => new Date(START + hour * HOUR).toISOString();
const local = (hour: number) => {
  const d = new Date(START + (hour + 9) * HOUR);
  return { month: d.getUTCMonth() + 1, day: d.getUTCDate(), clock: d.toISOString().slice(11, 16) };
};
type Wording = (hour: number) => string;
const en: Wording = (hour) => {
  const { month, day, clock } = local(hour);
  return `${month === 11 ? "Nov" : month === 12 ? "Dec" : "Jan"}\u00a0${day}, ${clock}`;
};
const zh: Wording = (hour) => {
  const { month, day, clock } = local(hour);
  return `${month}月${day}日 ${clock}`;
};

/** Heights every hour, straight between the given ones. */
function hourly(
  knots: readonly (readonly [hour: number, height: number, says?: string])[],
  time: Wording = en,
): LifeStep[] {
  const out: LifeStep[] = [];
  knots.forEach(([hour, height, says], i) => {
    const next = knots[i + 1];
    const steps = next === undefined ? 1 : next[0] - hour;
    for (let k = 0; k < steps; k++) {
      const to = next?.[1] ?? height;
      out.push({
        at: iso(hour + k),
        height: height + ((to - height) * k) / steps,
        time: time(hour + k),
        ...(says === undefined ? {} : { says }),
      });
    }
  });
  return out;
}

const event = (hour: number, what: string, time: Wording = en): LifeEvent => ({
  at: iso(hour),
  what,
  time: time(hour),
});

const LAST = 164;
const EN: WaveLifeProps = {
  id: "topic-life",
  name: "The life of a wave",
  points: hourly([
    [0, 60, "3 sources, the latest is Lobsters"],
    [6, 150, "4 sources, the latest is The Example Times"],
    [27, 205, "High water"],
    [28, 204, "4 sources, the latest is The Example Times"],
    [90, 182, "5 sources, the latest is Hacker News"],
    [144, 120, "5 sources, the latest is Hacker News"],
    [LAST, 196, "6 sources, the latest is DEV.to"],
  ]),
  start: iso(LAST),
  flat: false,
  events: [
    event(0, "became a wave"),
    event(27, "high water, 205"),
    event(135, "summary corrected"),
  ],
  summary:
    "Wave height from Nov 12, 18:00 to Nov 19, 14:00: 60 at the first scan, 205 at high water on Nov 13, 21:00, 196 at the last scan.",
  label: "Choose a scan",
  hint: "Drag to see each scan",
  table: {
    caption: "Wave height day by day",
    head: ["Day", "Highest", "Lowest", "At the day's last scan"],
    rows: [
      ["Nov 12", "148", "60", "135"],
      ["Nov 13", "205", "150", "202"],
    ],
  },
};

/** Sixty days of a point an hour. */
const LONG: LifeStep[] = Array.from({ length: 60 * 24 }, (_, h) => ({
  at: iso(h),
  height: Math.max(3, 100 + 90 * Math.sin(h / 60) * Math.exp(-h / 900) - h / 20),
  time: en(h),
}));

export default states(WaveLife, {
  default: EN,
  one: { ...EN, points: EN.points.slice(0, 1), start: iso(0), events: EN.events.slice(0, 1) },
  none: { ...EN, points: [], events: [] },
  skewed: {
    ...EN,
    points: hourly([
      [0, 3],
      [2, 242],
      [8, 40],
      [LAST, 5, "7 sources, the latest is DEV.to"],
    ]),
  },
  flat: {
    ...EN,
    flat: true,
    start: iso(96),
    points: hourly([
      [0, 70, "3 sources, the latest is Lobsters"],
      [96, 142, "High water"],
      [97, 140, "4 sources, the latest is Hacker News"],
      [144, 19, "went flat"],
      [LAST, 12],
    ]),
  },
  long: { ...EN, points: LONG, start: LONG.at(-1)?.at ?? iso(0) },
  zh: {
    ...EN,
    name: "一个浪的一生",
    points: hourly(
      [
        [0, 60, "3 个来源，最近加入的是 Lobsters"],
        [27, 205, "满潮"],
        [28, 204, "5 个来源，最近加入的是 Hacker News"],
        [LAST, 196, "6 个来源，最近加入的是 DEV.to"],
      ],
      zh,
    ),
    events: [event(0, "成浪", zh), event(27, "满潮，205", zh)],
    label: "选一次扫描",
    hint: "左右拖动，看每次扫描",
  },
});
