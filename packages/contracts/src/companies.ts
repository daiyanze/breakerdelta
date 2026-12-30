import { z } from "zod";

export const COMPANIES_MAX = 200;
export const COMPANY_ALIASES_MAX = 40;

const AliasSchema = z.string().trim().min(2).max(60);

export const CompanySchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
    name: z.string().trim().min(1).max(60),
    zh: z.string().trim().min(1).max(60).optional(),
    zhHant: z.string().trim().min(1).max(60).optional(),
    aliases: z.array(AliasSchema).max(COMPANY_ALIASES_MAX).default([]),
    exact: z.array(AliasSchema).max(COMPANY_ALIASES_MAX).default([]),
  })
  .strict();
export type Company = z.infer<typeof CompanySchema>;

type Row = [
  id: string,
  name: string,
  zh: [string, string] | null,
  aliases: string[],
  exact?: string[],
];

const ROWS: Row[] = [
  ["anthropic", "Anthropic", null, ["Anthropic", "Claude"]],
  [
    "google",
    "Google",
    ["谷歌", "谷歌"],
    ["Google", "谷歌", "Alphabet", "Gemini", "DeepMind", "Waymo", "NotebookLM"],
  ],
  [
    "nvidia",
    "Nvidia",
    ["英伟达", "輝達"],
    ["Nvidia", "英伟达", "英偉達", "輝達", "Jensen Huang", "黄仁勋", "黃仁勳"],
  ],
  [
    "openai",
    "OpenAI",
    null,
    ["OpenAI", "ChatGPT", "GPT-#", "Sam Altman", "奥特曼", "奧特曼"],
    ["Sora"],
  ],
  [
    "microsoft",
    "Microsoft",
    ["微软", "微軟"],
    ["Microsoft", "微软", "微軟", "Copilot", "Azure", "GitHub"],
  ],
  ["meta", "Meta", null, ["Llama", "Zuckerberg", "扎克伯格", "祖克柏"], ["Meta"]],
  ["amazon", "Amazon", ["亚马逊", "亞馬遜"], ["Amazon", "亚马逊", "亞馬遜", "AWS"]],
  ["oracle", "Oracle", ["甲骨文", "甲骨文"], ["Oracle", "甲骨文"]],
  ["apple", "Apple", ["苹果", "蘋果"], ["Apple", "苹果", "蘋果", "Siri"]],
  ["mistral", "Mistral", null, ["Mistral"]],
  ["adobe", "Adobe", null, ["Adobe", "Firefly"]],
  ["xai", "xAI", null, ["xAI", "Grok"]],
  [
    "alibaba",
    "Alibaba",
    ["阿里巴巴", "阿里巴巴"],
    ["Alibaba", "阿里巴巴", "阿里云", "阿里雲", "通义", "通義", "Qwen"],
  ],
  ["tencent", "Tencent", ["腾讯", "騰訊"], ["Tencent", "腾讯", "騰訊", "混元", "Hunyuan"]],
  [
    "bytedance",
    "ByteDance",
    ["字节跳动", "字節跳動"],
    ["ByteDance", "字节跳动", "字節跳動", "豆包", "Doubao", "TikTok"],
  ],
  ["baidu", "Baidu", ["百度", "百度"], ["Baidu", "百度", "文心", "Ernie"]],
  ["huawei", "Huawei", ["华为", "華為"], ["Huawei", "华为", "華為", "昇腾", "昇騰"]],
  ["deepseek", "DeepSeek", null, ["DeepSeek", "深度求索"]],
  ["moonshot", "Moonshot AI", ["月之暗面", "月之暗面"], ["Moonshot", "月之暗面", "Kimi"]],
  ["zhipu", "Zhipu AI", ["智谱", "智譜"], ["Zhipu", "智谱", "智譜"], ["GLM"]],
  ["tsmc", "TSMC", ["台积电", "台積電"], ["TSMC", "台积电", "台積電"]],
  ["amd", "AMD", null, ["AMD"]],
  ["intel", "Intel", ["英特尔", "英特爾"], ["Intel", "英特尔", "英特爾"]],
  ["samsung", "Samsung", ["三星", "三星"], ["Samsung", "三星"]],
  ["perplexity", "Perplexity", null, ["Perplexity"]],
  ["hugging-face", "Hugging Face", null, ["Hugging Face", "HuggingFace"]],
  ["cursor", "Cursor", null, ["Anysphere"], ["Cursor"]],
  ["cohere", "Cohere", null, ["Cohere"]],
  ["stability", "Stability AI", null, ["Stability AI", "Stable Diffusion"]],
  ["midjourney", "Midjourney", null, ["Midjourney"]],
  ["elevenlabs", "ElevenLabs", null, ["ElevenLabs"]],
  ["databricks", "Databricks", null, ["Databricks"]],
  ["palantir", "Palantir", null, ["Palantir"]],
  ["coreweave", "CoreWeave", null, ["CoreWeave"]],
];

export const DEFAULT_COMPANIES: Company[] = ROWS.map(([id, name, zh, aliases, exact = []]) => ({
  id,
  name,
  ...(zh === null ? {} : { zh: zh[0], zhHant: zh[1] }),
  aliases,
  exact,
}));
