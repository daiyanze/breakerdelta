/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { StorySheet, type StorySheetProps } from "./StorySheet.tsx";

// Invented text. The story and what stands under the facts are the page's
// own components; plain paragraphs stand in for them here.
const plain: Omit<StorySheetProps, "children"> = {
  id: "story-sheet-title",
  title: { text: "A sample harbour reopens two days after the storm", lang: "en" },
  byline: "6 independent sources, 31 echoes",
  factsName: "The wave in figures",
  facts: [
    { label: "High water", value: "196, Nov 19 at 14:00" },
    { label: "Became a wave", value: "Nov 12 at 18:00" },
    { label: "From first report to wave", value: "1 h" },
    { label: "Ahead of the mainstream press", value: "3 h" },
  ],
};

const base = { ...plain, kicker: { text: "Infrastructure & chips", href: "#section" } };

const text = (
  <p>
    The harbour board said on Tuesday that ships may come in again, two days after the storm closed
    the gates. Pilots will bring the first six vessels in before noon.
  </p>
);

export default states(StorySheet, {
  default: { ...base, rail: <p>Read next</p>, children: text },
  plain: { ...plain, facts: plain.facts.slice(0, 2), children: text },
  zh: {
    ...base,
    kicker: { text: "算力与芯片", href: "#section" },
    title: { text: "风暴过后两天，示例港口重新开放", lang: "zh" },
    byline: "6 个独立来源，31 条回波",
    factsName: "这道浪的数字",
    facts: [
      { label: "最高", value: "196，11月19日 14:00" },
      { label: "成浪", value: "11月12日 18:00" },
    ],
    children: <p lang="zh">港务局周二表示，风暴关闭闸门两天之后，船只可以重新进港。</p>,
  },
});
