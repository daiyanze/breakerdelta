/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { area } from "./area.ts";
import WavePeek, { type WavePeekProps } from "./WavePeek.island.tsx";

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
  young: props([40, 96, 131, 168]),
  one: props([120]),
});
