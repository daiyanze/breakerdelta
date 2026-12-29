export interface Override {
  readonly hans: string;
  readonly hant: string;
  readonly why: string;
}

export const OVERRIDES: readonly Override[] = [
  {
    hans: "发布",
    hant: "發布",
    why: "s2twp turns it into 釋出, which in Taiwan is a software release; news announces (發布)",
  },
  {
    hans: "悉尼",
    hant: "雪梨",
    why: "the city is 雪梨 in Taiwan; s2twp leaves 悉尼",
  },
  {
    hans: "报道",
    hant: "報導",
    why: "Taiwan writes news coverage as 報導; s2twp keeps 報道",
  },
  {
    hans: "特朗普",
    hant: "川普",
    why: "Taiwan media call the US president 川普; s2twp leaves 特朗普",
  },
  {
    hans: "普京",
    hant: "普丁",
    why: "Taiwan media write 普丁; s2twp leaves 普京",
  },
  {
    hans: "质量",
    hant: "品質",
    why: "in Taiwan 質量 is physical mass; quality is 品質",
  },
  {
    hans: "菠萝",
    hant: "鳳梨",
    why: "the fruit is 鳳梨 in Taiwan; s2twp gives 菠蘿",
  },
  {
    hans: "天后",
    hant: "天後",
    why: "s2twp reads 天后 as the goddess and keeps it; on this site it is always 'N days later'",
  },
  {
    hans: "回归",
    hant: "回歸",
    why: "a return (a founder back, a team back) is 回歸; s2twp gives 迴歸, which in Taiwan is statistical regression",
  },
  {
    hans: "回归测试",
    hant: "迴歸測試",
    why: "regression testing keeps 迴歸, against the 回歸 row above",
  },
  {
    hans: "线性回归",
    hant: "線性迴歸",
    why: "linear regression keeps 迴歸, against the 回歸 row above",
  },
];
