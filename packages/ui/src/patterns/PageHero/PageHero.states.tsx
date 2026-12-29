/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { PageHero } from "./PageHero.tsx";

// Sample data from boards 11, 13 and 15. The title's length and the text's
// set the layout, so long text in each language is a state (ADR 0020,
// section 12).

export default states(PageHero, {
  default: {
    title: "What changed?",
    text: "Every hour the stand gets a new edition. This is the list of what is different from the one before: waves that formed, rose, went flat, every summary we rewrote, corrected or withdrew, and every call that was judged.",
  },
  long: {
    title: "Everything that changed since yesterday’s internationalisation announcement",
    text: "Every hour the stand gets a new edition. This is the list of what is different from the one before, with the address https://example.com/a-very-long-path-without-a-single-space-in-it-at-all to show that a long word breaks instead of pushing the page wider.",
  },
  zh: {
    title: "有什么变化？",
    text: "报摊每小时换一版。这里列出这一版和上一版的不同：新成的、上涨的、平息的浪，每一条改写、更正或撤回的摘要，以及每一个有了结论的判断。",
  },
  ja: {
    title: "何が変わった？",
    text: "売り場の版は毎時入れ替わります。ここには前の版との違いを並べます。新しい波、高くなった波、凪いだ波、書き直し・訂正・撤回された要約、そして判定が出た予測です。",
  },
  "long-zh": {
    title: "自从昨天那一版以来到底有哪些故事发生了变化？",
    text: "报摊每小时换一版。这里列出这一版和上一版的不同：新成的、上涨的、平息的浪，每一条改写、更正或撤回的摘要，以及每一个由人确认、有了结论的判断。没有变化的浪不会出现在这里。",
  },
  "long-ja": {
    title: "きのうの版からどの話題がどのように変わったのか？",
    text: "売り場の版は毎時入れ替わります。ここには前の版との違いを並べます。新しい波、高くなった波、凪いだ波、書き直し・訂正・撤回された要約、そして人が確認して判定が出た予測です。変わらなかった波はここには出ません。",
  },
});
