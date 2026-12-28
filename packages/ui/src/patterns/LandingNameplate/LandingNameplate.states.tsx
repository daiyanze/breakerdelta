/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { LandingNameplate } from "./LandingNameplate.tsx";

// The dateline's text is the landing strings' (`apps/landing/src/core/strings/`);
// the day is a sample. The name is the same in every language; the
// dateline's length and the calendar's month are not, so each language is a
// state (ADR 0020, section 12).
export default states(LandingNameplate, {
  default: {
    home: "/",
    name: "Breaker Delta",
    dateline: {
      edition: "News, measured as waves",
      month: "Dec",
      day: "28",
      date: "Monday, December 28, 2026",
      dateTime: "2026-12-28",
      note: "Hourly, free, open source",
    },
  },
  // The 404 page: its own picture holds the mascots, and it has no dateline.
  plain: { home: "/", name: "Breaker Delta", mascots: false },
  zh: {
    home: "/zh-hans/",
    name: "Breaker Delta",
    dateline: {
      edition: "把新闻量成浪",
      month: "12月",
      day: "28",
      date: "2026年12月28日星期一",
      dateTime: "2026-12-28",
      note: "每小时更新，免费，开源",
    },
  },
  ja: {
    home: "/ja/",
    name: "Breaker Delta",
    dateline: {
      edition: "ニュースを、波として測る",
      month: "12月",
      day: "28",
      date: "2026年12月28日月曜日",
      dateTime: "2026-12-28",
      note: "毎時更新、無料、オープンソース",
    },
  },
});
