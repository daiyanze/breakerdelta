import { colorOf, size, type TypeStyle, typeStyle } from "@bd/ui/tokens";
import type { CSSProperties } from "react";

export const WIDTH = 600;

export const PAPER = colorOf("paper", "light");
export const INK = colorOf("ink", "light");
export const INK_2 = colorOf("ink-2", "light");
export const HAIR = colorOf("hair", "light");
export const SUN = colorOf("sun", "light");
export const ON_SUN = colorOf("on-sun", "light");
export const RED = colorOf("red", "light");
export const BLUE = colorOf("blue", "light");
export const RULE = size("rule-heavy");
export const THIN = size("rule-thin");
export const GAP = size("space-1");

export const SPACE = {
  xs: size("space-2"),
  sm: size("space-3"),
  md: size("space-4"),
  lg: size("space-5"),
  xl: size("space-6"),
} as const;

export function font(name: TypeStyle): CSSProperties {
  const t = typeStyle(name);
  return {
    fontFamily: t.family,
    fontSize: t.size,
    lineHeight: t.lineHeight,
    fontWeight: t.weight,
    fontStyle: t.style,
    letterSpacing: t.tracking,
  };
}
