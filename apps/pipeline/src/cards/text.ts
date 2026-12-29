import type { Language } from "@bd/contracts";

type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface CardWords {
  kicker: string;
  edition(label: string): string;
  day(month: Month, day: number): string;
  editionLine(label: string, month: Month, day: number): string;
  sources(count: number): string;
  echoes(count: number): string;
  comma: string;

  wavesUp(count: number): string;
  newToday(count: number): string;
  aboutTitle: readonly string[];
  pitch: string;
}

const MONTHS: Record<Month, string> = {
  1: "Jan",
  2: "Feb",
  3: "Mar",
  4: "Apr",
  5: "May",
  6: "Jun",
  7: "Jul",
  8: "Aug",
  9: "Sep",
  10: "Oct",
  11: "Nov",
  12: "Dec",
};

const plural = (count: number, one: string, other: string) =>
  `${count} ${count === 1 ? one : other}`;

export const CARD_WORDS: Record<Language, CardWords> = {
  en: {
    kicker: "Tallest wave right now",
    edition: (label) => `The ${label} edition`,
    day: (month, day) => `${MONTHS[month]} ${day}`,
    editionLine: (label, month, day) => `The ${label} edition, ${MONTHS[month]} ${day}`,
    sources: (count) => plural(count, "source", "sources"),
    echoes: (count) => plural(count, "echo", "echoes"),
    comma: ", ",
    wavesUp: (count) => (count === 1 ? "wave up" : "waves up"),
    newToday: (count) => `${count} new today`,
    aboutTitle: ["News, measured", "as waves."],
    pitch: "One source is an echo. Enough independent sources make a wave.",
  },
  zh: {
    kicker: "此刻最高的浪",
    edition: (label) => `${label} 版`,
    day: (month, day) => `${month}月${day}日`,
    editionLine: (label, month, day) => `${month}月${day}日 ${label} 版`,
    sources: (count) => `${count} 个来源`,
    echoes: (count) => `${count} 条回波`,
    comma: "，",
    wavesUp: () => "个浪",
    newToday: (count) => `今天新成 ${count} 个`,
    aboutTitle: ["新闻，", "用浪来衡量。"],
    pitch: "一个来源只是回波。足够多的独立来源，才成为浪。",
  },
  "zh-Hant": {
    kicker: "此刻最高的浪",
    edition: (label) => `${label} 版`,
    day: (month, day) => `${month}月${day}日`,
    editionLine: (label, month, day) => `${month}月${day}日 ${label} 版`,
    sources: (count) => `${count} 個來源`,
    echoes: (count) => `${count} 條回波`,
    comma: "，",
    wavesUp: () => "個浪",
    newToday: (count) => `今天新成 ${count} 個`,
    aboutTitle: ["新聞，", "用浪來衡量。"],
    pitch: "一個來源只是回波。足夠多的獨立來源，才成為浪。",
  },
  ja: {
    kicker: "いまいちばん高い波",
    edition: (label) => `${label} 版`,
    day: (month, day) => `${month}月${day}日`,
    editionLine: (label, month, day) => `${month}月${day}日 ${label} 版`,
    sources: (count) => `情報源 ${count}`,
    echoes: (count) => `エコー ${count}`,
    comma: "、",
    wavesUp: () => "立っている波",
    newToday: (count) => `きょう新たに${count}`,
    aboutTitle: ["ニュースを、", "波で測る。"],
    pitch: "ひとつの情報源はエコー。独立した情報源がそろえば波になる。",
  },
};

export function monthDay(day: string): { month: Month; day: number } {
  return { month: Number(day.slice(5, 7)) as Month, day: Number(day.slice(8, 10)) };
}

const ALL_MONTHS = Object.keys(MONTHS).map(Number) as Month[];

export const HOST = "abcdefghijklmnopqrstuvwxyz0123456789.-:[]";

export function cardCharacters(
  words: CardWords,
  latin: boolean,
): { edition: string; counts: string; kicker: string } {
  const unique = (text: string) =>
    [...new Set(text)]
      .filter((c) => latin || c > "~")
      .sort()
      .join("");
  const times = "0123456789:";
  return {
    edition: unique(
      times +
        HOST +
        words.edition("") +
        ALL_MONTHS.map((m) => words.day(m, 1) + words.editionLine("", m, 1)).join("") +
        words.pitch,
    ),
    counts: unique(
      times +
        words.comma +
        [1, 2].map((n) => words.sources(n) + words.echoes(n) + words.newToday(n)).join(""),
    ),
    kicker: unique(words.kicker),
  };
}
