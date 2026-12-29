/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { Notice } from "./Notice.tsx";

// Sample data from board 03. The text sets the box's height, and Chinese
// ends its sentence without a space (ADR 0020, section 12).
export default states(Notice, {
  default: {
    title: "Correction, Nov 18 at 09:30",
    text: {
      text: "Version 2 gave the petition count as “250,000”. It should be “more than 180,000”.",
      lang: "en",
    },
    kept: "The original text is kept and this correction stands.",
  },
  zh: {
    title: "更正，11月18日 09:30",
    text: { text: "第 2 版把请愿人数写成“25 万”，应为“超过 18 万”。", lang: "zh" },
    kept: "原文保留，以本更正为准。",
  },
});
