/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { WaveHeight } from "./WaveHeight.tsx";

// Board 09's text, with the half-life at the settings' default (24 hours),
// and the site's Chinese and Japanese for it. A part's name sets the
// rows' layout and the time labels the chart's, so long text and each
// language are states (ADR 0020, section 12).
export default states(WaveHeight, {
  default: {
    id: "height",
    anchor: "height",
    name: "How tall is a wave?",
    note: "The number beside every headline. It has no unit. It only means something next to the other waves.",
    parts: [
      { name: "Echoes", text: "How many separate items mention the story." },
      { name: "Sources", text: "How many independent sources they come from." },
      {
        name: "Attention",
        text: "Points, stars and replies on those items, where the source reports them.",
      },
      { name: "Freshness", text: "With nothing new, the height halves every 24 hours." },
    ],
    chart: {
      label:
        "A curve that halves every 24 hours: 200, then 100 after 24 hours, then 50 after 48 hours",
      first: "24 hours",
      second: "48 hours",
    },
    caption:
      "A story stays on the front page only while people keep talking about it. After 7 quiet days it leaves; its page stays.",
  },
});
