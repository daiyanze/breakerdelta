/** @jsxImportSource dicranum */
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
  // The site's pages (`apps/web`): the name is the front page's heading, and the sections' row follows the dateline.
  site: {
    home: "/",
    name: "Breaker Delta",
    heading: true,
    dateline: {
      edition: "14:00 edition",
      month: "Nov",
      day: "19",
      date: "Thursday, Nov 19",
      dateTime: "2026-11-19",
      note: "16 waves up",
      // An edition's page: the steps to the editions beside it; the latest has none after it.
      pager: {
        previous: { label: "Previous edition", href: "/edition/20261119T0400" },
        next: { label: "Next edition" },
      },
      // The day's editions, behind a small menu after the date.
      picker: {
        label: "Editions",
        items: [
          { label: "12:00", href: "/edition/20261119T0300" },
          { label: "13:00", href: "/edition/20261119T0400" },
          { label: "14:00", href: "/", current: true },
        ],
      },
    },
    nav: {
      label: "Main",
      links: [
        { href: "/", label: "Front page", current: true },
        { href: "/reports", label: "Reports" },
        { href: "/sources", label: "Sources" },
        { href: "/about", label: "About" },
      ],
    },
  },
  // An instance under its own name: set plain, no mascots; no edition yet, so the row carries the double rule.
  own: {
    home: "/",
    name: "The Harbour Gazette of Applied Machine Learning",
    nav: {
      label: "Main",
      links: [
        { href: "/", label: "Front page" },
        { href: "/about", label: "About", current: true },
      ],
    },
  },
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
