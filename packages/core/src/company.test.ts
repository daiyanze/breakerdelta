import { describe, expect, test } from "bun:test";
import { DEFAULT_COMPANIES } from "@bd/contracts";
import { companiesIn } from "./company.ts";

const named = companiesIn(DEFAULT_COMPANIES);

describe("the companies a title names (owner, 2026-12-29)", () => {
  test("the owner's list holds 34 companies, each with an id of its own", () => {
    expect(DEFAULT_COMPANIES).toHaveLength(34);
    expect(new Set(DEFAULT_COMPANIES.map((c) => c.id)).size).toBe(34);
  });

  test("an alias matches in any case, and a title may name several", () => {
    expect(named("NVIDIA and openai sign a chip deal")).toEqual(["nvidia", "openai"]);
    expect(named("A title that names nobody")).toEqual([]);
  });

  test("an alias in Latin letters is a whole word", () => {
    expect(named("Intelligence report on amazonian metadata")).toEqual([]);
    expect(named("Intel's new fab")).toEqual(["intel"]);
    expect(named("Hugging  Face hub, and HuggingFace")).toEqual(["hugging-face"]);
  });

  test("a product or a subsidiary counts for its parent", () => {
    expect(named("DeepMind paper on Gemini")).toEqual(["google"]);
    expect(named("GitHub Copilot gets agents")).toEqual(["microsoft"]);
    expect(named("AWS outage")).toEqual(["amazon"]);
    expect(named("Grok update")).toEqual(["xai"]);
  });

  test("three people count for their company, and one for none", () => {
    expect(named("Sam Altman says so")).toEqual(["openai"]);
    expect(named("黄仁勋谈芯片")).toEqual(["nvidia"]);
    expect(named("Zuckerberg on glasses")).toEqual(["meta"]);
    expect(named("Musk and 马斯克")).toEqual([]);
    expect(named("Altman Solon publishes a survey")).toEqual([]);
  });

  test("a word that is also a common one counts only as the company writes it", () => {
    expect(named("Meta opens a lab")).toEqual(["meta"]);
    expect(named("A meta analysis of cursor movement, sora and glm fits")).toEqual([]);
    expect(named("Cursor raises, Sora ships, GLM is out")).toEqual(["openai", "zhipu", "cursor"]);
    expect(named("Codex in the wild")).toEqual([]);
  });

  test("GPT with a number is OpenAI's, the letters alone are not", () => {
    expect(named("GPT-5 is out")).toEqual(["openai"]);
    expect(named("gpt-4o and GPT-5.5 compared")).toEqual(["openai"]);
    expect(named("A GPT for every desk")).toEqual([]);
    expect(named("GPT-style models")).toEqual([]);
  });

  test("Chinese names match inside a sentence, Simplified and Traditional", () => {
    expect(named("谷歌Gemini发布，微软跟进")).toEqual(["google", "microsoft"]);
    expect(named("輝達與台積電合作")).toEqual(["nvidia", "tsmc"]);
    expect(named("阿里云降价")).toEqual(["alibaba"]);
    expect(named("阿里地区的天气")).toEqual([]);
    expect(named("小米和 Arm 的新闻")).toEqual([]);
  });

  test("full-width letters are read as plain ones", () => {
    expect(named("ＯｐｅｎＡＩ 发布")).toEqual(["openai"]);
  });

  test("a company with no alias names nothing, and a sign in an alias is itself", () => {
    const own = companiesIn([
      { id: "none", aliases: [], exact: [] },
      { id: "plus", aliases: ["C++ Co."], exact: [] },
    ]);
    expect(own("c++ co. ships")).toEqual(["plus"]);
    expect(own("c Co ships")).toEqual([]);
  });
});
