/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { TopicHeader, type TopicHeaderProps, type TopicSummary } from "./TopicHeader.tsx";

// A drawn stand-in for a publisher's photo, 4:3, so its frame shows around it.
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><path fill="gray" d="M0 0h4v3H0z"/><path fill="silver" d="M0 3l1.4-1.6L2.4 2.4 3 1.8 4 3z"/></svg>',
)}`;

const SUMMARY: TopicSummary = {
  kind: "published",
  cautions: [],
  body: {
    lang: "en",
    text: "The board said in a letter that the founder will not return as chief executive, and named the finance chief to run the company until spring.",
  },
  corrections: [],
  by: { text: "Written by AI, version 1, Nov 12 at 18:05", href: "/how#who" },
};

const EN: TopicHeaderProps = {
  id: "topic-title",
  title: { lang: "en", text: "Chipmaker board rules out bringing back its founder CEO" },
  summary: SUMMARY,
  image: {
    src: PHOTO,
    width: 1200,
    height: 900,
    credit: { text: "Image: example.com", href: "https://example.com/board" },
  },
  copy: {
    path: "/topic/chipmaker-board-founder-ceo",
    label: "Copy link",
    copied: "Copied",
    failed: "Not copied",
  },
  json: { href: "/api/v1/topics/chipmaker-board-founder-ceo", label: "JSON" },
};
const { image: _image, ...PLAIN } = EN;

const CORRECTED: TopicSummary = {
  ...SUMMARY,
  corrections: [
    {
      id: "c1",
      title: "Correction, Nov 18 at 09:30:",
      text: { lang: "en", text: "The finance chief runs the company until spring, not summer." },
    },
  ],
  by: { text: "Written by AI, version 3, Nov 19 at 10:05", href: "/how#who" },
  earlier: {
    name: "Earlier versions (2)",
    versions: [
      {
        version: 3,
        text: "Version 3, Nov 19 at 10:05.",
        reason: { lang: "en", text: "Two new sources." },
      },
      {
        version: 2,
        text: "Version 2, Nov 14 at 12:05.",
        reason: { lang: "en", text: "The board's letter was published." },
        corrected: "Corrected once.",
      },
      {
        version: 1,
        text: "Version 1, Nov 12 at 18:05.",
        reason: { lang: "en", text: "First version." },
      },
    ],
  },
};

const LONG = "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft";

export default states(TopicHeader, {
  default: EN,
  plain: PLAIN,
  corrected: { ...EN, summary: CORRECTED },
  open: {
    ...EN,
    summary: {
      ...CORRECTED,
      earlier: { ...(CORRECTED.earlier as NonNullable<TopicSummary["earlier"]>), open: true },
    },
  },
  unverified: {
    ...PLAIN,
    summary: {
      ...SUMMARY,
      cautions: [
        { kind: "unverified", name: "Unverified", why: "Only one first-hand source so far." },
        { kind: "unread", name: "Not read in full", why: "Written from headlines alone." },
      ],
    },
  },
  flat: { ...PLAIN, notes: [["This wave went flat on Nov 12."]] },
  merged: {
    ...PLAIN,
    notes: [
      [
        "Includes “",
        { lang: "ja", text: "創業者 CEO 退任" },
        "”, merged on Nov 14 with 9 reports.",
      ],
    ],
  },
  withdrawn: {
    ...PLAIN,
    summary: {
      kind: "withdrawn",
      lead: "Summary withdrawn, Nov 14 at 11:00.",
      text: { lang: "en", text: "Its main source took the report back." },
    },
  },
  none: {
    ...PLAIN,
    summary: {
      kind: "none",
      lead: "No summary yet.",
      text: { lang: "en", text: "Formed Nov 19 at 14:00; the next one is due at 15:00." },
    },
  },
  save: {
    ...EN,
    save: {
      href: "/og/topic/chipmaker-board-founder-ceo/en-tall.png",
      file: "chipmaker-board-founder-ceo-en.png",
      label: "Save image",
    },
  },
  long: {
    ...EN,
    title: { lang: "de", text: `${LONG} and eleven others announce a merger` },
    notes: [["Includes “", { lang: "de", text: LONG }, "”, merged on Nov 14 with 1,204 reports."]],
    summary: { ...SUMMARY, body: { lang: "de", text: `${LONG}. ${SUMMARY.body.text}` } },
  },
  zh: {
    ...EN,
    title: { lang: "zh", text: "芯片制造商董事会排除创始人回任 CEO 的可能" },
    summary: {
      ...SUMMARY,
      body: {
        lang: "zh",
        text: "董事会在一封信里说，创始人不会回来当 CEO，公司由财务主管代管到明年春天。",
      },
      by: { text: "AI 撰写，第 1 版，11月12日 18:05", href: "/zh/how#who" },
    },
    copy: { ...EN.copy, label: "复制链接", copied: "已复制", failed: "未能复制" },
  },
  ja: {
    ...EN,
    title: { lang: "ja", text: "半導体メーカーの取締役会、創業者の CEO 復帰を否定" },
    summary: {
      ...SUMMARY,
      body: {
        lang: "ja",
        text: "取締役会は書簡で、創業者は CEO に戻らないとし、春まで財務責任者が会社を率いるとした。",
      },
      by: { text: "AI が作成、第 1 版、11月12日 18:05", href: "/ja/how#who" },
    },
    copy: { ...EN.copy, label: "リンクをコピー", copied: "コピー済み", failed: "コピー失敗" },
  },
});
