import { CJK, SHARE_CARD, SITE_CARD } from "@bd/ui/tokens";
import { band, PAINT } from "./art.ts";
import { type Box, box, type CardEngine, type Style } from "./engine.ts";
import type { CardFont } from "./fonts.ts";
import {
  COUNTS,
  display,
  EDITION,
  fitLine,
  HAN,
  headerStyle,
  INHERITED_LINE,
  KICKER,
  type Layout,
  oneLine,
  type Text,
  textBox,
} from "./layout.ts";
import type { SiteCard, SiteData } from "./request.ts";
import { CARD_WORDS, type CardWords, monthDay } from "./text.ts";

const FORMAT = SHARE_CARD.landscape;
const INNER = FORMAT.width - 2 * FORMAT.side;
const NUMBER: CardFont[] = ["fraunces-900-number"];

type Of<K extends SiteData["card"]> = Extract<SiteData, { card: K }>;

const editionFonts = (lang: SiteData["lang"]): CardFont[] => [
  "instrument-sans-600-edition",
  ...EDITION[lang],
];

async function widthOf(layout: Layout, text: Text): Promise<number> {
  const row = box({ display: "flex" }, [
    textBox({ ...text, style: { ...text.style, ...oneLine } }),
  ]);
  return (await layout(row, { height: FORMAT.height })).width;
}

function displayLine(
  layout: Layout,
  text: string,
  lang: string,
  max: number,
  width: number,
  style: (size: number) => Style = () => ({}),
): Promise<Text> {
  return fitLine(
    layout,
    (size) => ({
      text,
      fonts: display(text, lang, size),
      style: { fontSize: size, ...style(size) },
    }),
    max,
    width,
  );
}

function labelOf(card: SiteCard, words: CardWords): string | null {
  const { data } = card;
  if (data.card === "about") return new URL(card.url).host;
  if (data.edition === null) return null;
  const { month, day } = monthDay(data.edition.day);
  return words.editionLine(data.edition.label, month, day);
}

async function header(layout: Layout, card: SiteCard, words: CardWords): Promise<Box> {
  const { lang } = card.data;
  const { icon, iconGap, label: labelSize } = SITE_CARD;
  const text = labelOf(card, words);
  const label =
    text === null
      ? null
      : await fitLine(
          layout,
          (size) => ({
            text,
            fonts: editionFonts(lang),
            style: { fontSize: size, lineHeight: 1 },
          }),
          labelSize,
          (INNER - icon - iconGap) / 2,
        );
  const labelWidth = label === null ? 0 : await widthOf(layout, label);
  const wordmark = await displayLine(
    layout,
    card.siteName,
    lang,
    FORMAT.wordmark,
    INNER - icon - iconGap - labelWidth - FORMAT.headerGap,
    (size) => ({ lineHeight: 1, letterSpacing: SHARE_CARD.wordmarkTracking * size }),
  );
  return box(
    {
      ...headerStyle(FORMAT),
      height: icon + FORMAT.headerPadding + FORMAT.headerRule,
      alignItems: "center",
    },
    [
      box({ display: "flex", width: icon + iconGap, height: icon, flexShrink: 0 }),
      box({ display: "flex", flexGrow: 1 }, [textBox(wordmark)]),
      ...(label === null ? [] : [textBox(label)]),
    ],
  );
}

function icon(svg: string): string {
  const { side, headerTop } = FORMAT;
  const size = SITE_CARD.icon;
  return svg.replace(
    /^(<svg [^>]*?)width="\d+" height="\d+"/,
    `$1x="${side}" y="${headerTop}" width="${size}" height="${size}"`,
  );
}

function headlineStyle(item: Of<"front">["top"][number], lang: string): Style {
  const f = SITE_CARD.front;
  const { text } = item.headline;
  const own = item.headline.lang === "und" ? lang : item.headline.lang;
  return {
    fontFamily: display(text, own, f.headline)
      .map((font) => `'${font}'`)
      .join(", "),
    fontSize: f.headline,
    lineHeight: HAN.test(text) ? CJK.titleLine : f.headlineLine,
  };
}

async function baselineShift(layout: Layout, height: Text, style: Style, text: string) {
  const ghost = (padding: number) =>
    box({ display: "flex", paddingTop: padding, ...style, ...oneLine }, text);
  const number = (padding: number) =>
    box({ display: "flex", paddingTop: padding }, [textBox(height)]);
  const probe = async (a: Box, b: Box) =>
    (await layout(box({ display: "flex", alignItems: "baseline" }, [a, b]), { width: 4000 }))
      .height;
  const far = 2 * SITE_CARD.front.height;
  return (await probe(number(far), ghost(0))) - (await probe(number(0), ghost(far)));
}

function row(height: Text, style: Style, text: string, shift: number, lines: number): Box {
  const f = SITE_CARD.front;
  const width = INNER - (f.listLeft - FORMAT.side) - f.heightColumn - f.rowGap;
  return box({ display: "flex", gap: f.rowGap, alignItems: "flex-start" }, [
    box({ display: "flex", width: f.heightColumn, flexShrink: 0, marginTop: Math.max(0, -shift) }, [
      textBox(height),
    ]),
    box(
      {
        display: "block",
        width,
        marginTop: Math.max(0, shift),
        lineClamp: lines,
        overflow: "hidden",
        ...style,
      },
      text,
    ),
  ]);
}

async function list(layout: Layout, data: Of<"front">): Promise<Box> {
  const f = SITE_CARD.front;
  const width = INNER - (f.listLeft - FORMAT.side);
  const rows: { one: Box; two: Box; heights: [number, number] }[] = [];
  for (const [i, item] of data.top.entries()) {
    const { text } = item.headline;
    if (text === "") continue;
    const height = await fitLine(
      layout,
      (size) => ({
        text: String(Math.round(item.height)),
        fonts: ["fraunces-900"],
        style: { fontSize: size, lineHeight: f.heightLine, color: i === 0 ? PAINT.red : PAINT.ink },
      }),
      f.height,
      f.heightColumn,
    );
    const headline = headlineStyle(item, data.lang);
    const shift = await baselineShift(layout, height, headline, text);
    const one = row(height, headline, text, shift, 1);
    const two = row(height, headline, text, shift, 2);
    const measure = async (tree: Box) => (await layout(tree, { width })).height;
    rows.push({ one, two, heights: [await measure(one), await measure(two)] });
  }
  let room = f.listBottom - f.listTop - f.listGap * Math.max(0, rows.length - 1);
  const chosen: Box[] = [];
  for (const [i, r] of rows.entries()) {
    const rest = rows.slice(i + 1).reduce((sum, next) => sum + next.heights[0], 0);
    const two = r.heights[1] + rest <= room;
    chosen.push(two ? r.two : r.one);
    room -= two ? r.heights[1] : r.heights[0];
  }
  return box(
    {
      display: "flex",
      flexDirection: "column",
      position: "absolute",
      left: f.listLeft,
      top: f.listTop,
      width,
      gap: f.listGap,
    },
    chosen,
  );
}

async function front(layout: Layout, data: Of<"front">, words: CardWords): Promise<Box[]> {
  const f = SITE_CARD.front;
  const count = await fitLine(
    layout,
    (size) => ({
      text: String(data.waveCount),
      fonts: NUMBER,
      style: {
        fontSize: size,
        lineHeight: f.numberLine,
        letterSpacing: SHARE_CARD.numberTracking * size,
      },
    }),
    f.number,
    f.numberWidth,
  );
  const label = await displayLine(
    layout,
    words.wavesUp(data.waveCount),
    data.lang,
    f.label,
    f.numberWidth,
    () => ({ lineHeight: INHERITED_LINE }),
  );
  const parts = [textBox(count), textBox(label)];
  if (data.formedToday > 0) {
    const badge = await fitLine(
      layout,
      (size) => ({
        text: words.newToday(data.formedToday),
        fonts: ["instrument-sans-700-counts", ...COUNTS[data.lang]],
        style: { fontSize: size, lineHeight: INHERITED_LINE },
      }),
      f.badge,
      f.numberWidth - 2 * f.badgePaddingX,
    );
    parts.push(
      box(
        {
          display: "flex",
          alignSelf: "flex-start",
          marginTop: f.badgeTop,
          padding: `${f.badgePaddingY}px ${f.badgePaddingX}px`,
          backgroundColor: PAINT.sun,
          color: PAINT.onSun,
          transform: `rotate(${f.badgeTurn}deg)`,
        },
        [textBox(badge)],
      ),
    );
  }
  const left = box(
    {
      display: "flex",
      flexDirection: "column",
      position: "absolute",
      left: FORMAT.side,
      top: f.numberTop,
      gap: f.numberGap,
    },
    parts,
  );
  return data.top.length === 0 ? [left] : [left, await list(layout, data)];
}

async function about(layout: Layout, data: Of<"about">, words: CardWords): Promise<Box> {
  const a = SITE_CARD.about;
  const cjk = HAN.test(words.aboutTitle.join(""));
  const title: Text[] = [];
  for (const text of words.aboutTitle) {
    title.push(
      await displayLine(layout, text, data.lang, a.title, INNER, (size) => ({
        lineHeight: cjk ? CJK.titleLine : a.titleLine,
        letterSpacing: (cjk ? CJK.titleTracking : a.titleTracking) * size,
      })),
    );
  }
  const pitch = box(
    {
      display: "flex",
      width: a.pitchWidth,
      fontFamily: editionFonts(data.lang)
        .map((font) => `'${font}'`)
        .join(", "),
      fontSize: a.pitch,
      lineHeight: a.pitchLine,
    },
    words.pitch,
  );
  return box(
    {
      display: "flex",
      flexDirection: "column",
      position: "absolute",
      left: FORMAT.side,
      top: a.top,
      width: INNER,
      gap: a.gap,
    },
    [box({ display: "flex", flexDirection: "column" }, title.map(textBox)), pitch],
  );
}

function fontsOf({ data, siteName }: SiteCard): CardFont[] {
  const { lang } = data;
  const words = CARD_WORDS[lang];
  const headlines =
    data.card === "front"
      ? data.top.flatMap(({ headline }) =>
          display(headline.text, headline.lang === "und" ? lang : headline.lang, 0),
        )
      : [];
  const all: CardFont[] = [
    ...display(siteName, lang, 0),
    ...display(words.aboutTitle.join(""), lang, 0),
    ...headlines,
    "fraunces-900",
    "fraunces-900-number",
    KICKER[lang],
    ...editionFonts(lang),
    "instrument-sans-700-counts",
    ...COUNTS[lang],
  ];
  return [...new Set(all)];
}

export async function siteCardSvg(engine: CardEngine, card: SiteCard): Promise<string> {
  const { width, height } = FORMAT;
  const fonts = fontsOf(card);
  const layout: Layout = (tree, size) => engine.layout(tree, size, fonts);
  const { data } = card;
  const words = CARD_WORDS[data.lang];
  const body =
    data.card === "front" ? await front(layout, data, words) : [await about(layout, data, words)];
  const root = box({ display: "flex", position: "relative", width, height, color: PAINT.ink }, [
    await header(layout, card, words),
    ...body,
  ]);
  const { svg } = await layout(root, { width, height });
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill="${PAINT.paper}"/>` +
    `${band(FORMAT)}${icon(engine.icon)}${svg}</svg>`
  );
}
