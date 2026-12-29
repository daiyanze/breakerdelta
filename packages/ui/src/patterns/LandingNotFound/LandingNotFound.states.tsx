/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { LandingNotFound } from "./LandingNotFound.tsx";

// Text from the landing strings (`apps/landing/src/core/strings/`). The
// text's length sets the layout, so long text and each language are states
// (ADR 0020, section 12). The hrefs are samples.
export default states(LandingNotFound, {
  default: {
    title: "The tide took this page.",
    text: "There is no page at this address. The link may be mistyped, or the page was taken down. Breaker called for it and got no answer, so Delta went to sleep in its place.",
    home: { href: "/", text: "Go to the front page" },
    beat: { href: "https://ai-tech.example.org/", text: "Open the AI and tech beat" },
    art: "404: Delta the cat asleep, curled up as the zero, and Breaker the gull calling from the top of a four",
  },
  long: {
    title:
      "The tide took this page, and no page of this site has ever stood at the internationalisation address you followed",
    text: "There is no page at https://example.com/a-very-long-path-without-a-single-space-in-it-at-all, so a long word breaks instead of pushing the page wider.",
    home: { href: "/", text: "Go back to the front page of Breaker Delta and start again" },
    beat: {
      href: "https://ai-tech.example.org/",
      text: "Open the AI and tech beat and read every wave that is up right now",
    },
    art: "404: Delta the cat asleep, curled up as the zero, and Breaker the gull calling from the top of a four",
  },
  zh: {
    title: "这一页被浪卷走了",
    text: "你要找的页面不在这里。可能是地址打错了，也可能它已经撤下。Breaker 喊了半天没人应，Delta 干脆睡在了它的位置上。",
    home: { href: "/zh-hans/", text: "去头版" },
    beat: { href: "https://ai-tech.example.org/zh-hans/", text: "打开 AI 与科技版" },
    art: "404：猫 Delta 蜷成一团睡在 0 的位置，海鸥 Breaker 站在 4 的顶上叫",
  },
  ja: {
    title: "このページは波にさらわれました",
    text: "このアドレスにページはありません。リンクの打ち間違いか、ページが取り下げられたのかもしれません。Breaker が呼んでも返事がないので、Delta はその場所で眠ってしまいました。",
    home: { href: "/ja/", text: "一面へ" },
    beat: { href: "https://ai-tech.example.org/ja/", text: "AI・テック版を開く" },
    art: "404：ゼロの位置で丸くなって眠る猫の Delta と、4 の上で鳴くカモメの Breaker",
  },
});
