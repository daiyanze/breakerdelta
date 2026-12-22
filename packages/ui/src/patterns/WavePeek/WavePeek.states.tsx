/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { area } from "../Mosaic/area.ts";
import WavePeek, { type WavePeekProps } from "./WavePeek.island.tsx";

// The chart closed: what it tells is read from the API when it is opened,
// which a catalog has not got. `peek.test.ts` checks what it tells.

const props = (heights: readonly number[]): WavePeekProps => {
  const drawn = area(heights, { max: 196, points: 24, box: { width: 200, height: 56 } });
  if (drawn === null) throw new Error("no chart");
  return {
    drawn,
    heights,
    until: "2026-11-19T05:00:00Z",
    api: "/api/v1/topics/chipmaker-ceo",
    label: "Echoes in the wave “Founder CEO is out”",
    more: "{count} more",
    lang: "en",
    timeZone: "Asia/Tokyo",
  };
};

const DAY = [
  88, 90, 87, 92, 96, 95, 99, 104, 103, 110, 118, 121, 130, 128, 137, 149, 152, 160, 171, 176, 184,
  183, 190, 196,
];

export default states(WavePeek, {
  default: props(DAY),
  // A wave up for a few hours: a shorter chart that starts at 0.
  young: props([40, 96, 131, 168]),
  // One run: the rise from nothing.
  one: props([120]),
});
