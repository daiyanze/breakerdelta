/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { NextWaves, type NextWavesProps } from "./NextWaves.tsx";

const rise = (from: number, to: number) =>
  Array.from({ length: 24 }, (_, i) => from + ((to - from) * i ** 2) / 23 ** 2);

const EN: NextWavesProps = {
  id: "next-waves",
  title: "Read next",
  points: 24,
  waves: [
    {
      href: "/topic/coding-agent-limits",
      title: { text: "Coding agents meet their first usage limits", lang: "en" },
      height: 142,
      trend: rise(60, 142),
      meta: "5 sources, up 18%",
    },
    {
      href: "/topic/smart-glasses-teardown",
      title: { text: "Teardown finds a second camera in the smart glasses", lang: "en" },
      height: 88,
      trend: rise(120, 88),
      meta: "4 sources, down 12%",
    },
    {
      href: "/topic/open-weights-price",
      title: { text: "Open weights at a quarter of the price", lang: "en" },
      height: 61,
      trend: rise(0, 61).slice(14),
      meta: "3 sources, new",
    },
  ],
};
const [first] = EN.waves;

export default states(NextWaves, {
  default: EN,
  one: { ...EN, waves: EN.waves.slice(0, 1) },
  bare: {
    ...EN,
    waves: EN.waves.map(({ href, title, height }) => ({ href, title, height })),
  },
  long: {
    ...EN,
    waves: [
      {
        ...(first as (typeof EN.waves)[number]),
        height: 12_288,
        title: {
          text: "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft announces a merger",
          lang: "de",
        },
      },
      ...EN.waves.slice(1),
    ],
  },
  zh: {
    ...EN,
    title: "接着读",
    waves: [
      { text: "编程代理首次遇到用量上限", meta: "5 个来源，涨 18%" },
      { text: "拆解发现智能眼镜里有第二颗摄像头", meta: "4 个来源，降 12%" },
      { text: "开放权重模型只要四分之一的价钱", meta: "3 个来源，新" },
    ].map(({ text, meta }, i) => ({
      ...(EN.waves[i] as (typeof EN.waves)[number]),
      title: { text, lang: "zh" },
      meta,
    })),
  },
});
