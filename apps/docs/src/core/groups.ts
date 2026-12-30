export const GROUPS = ["start", "reading", "self-hosting", "operating", "reference"] as const;
export type Group = (typeof GROUPS)[number];
