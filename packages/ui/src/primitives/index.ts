/**
 * `@bd/ui/primitives` (ADR 0020, section 3): the small parts the
 * patterns share that dicranum has none of. Buttons, tabs and fields are
 * dicranum's own.
 */

export { Notice, type NoticeProps } from "./Notice/Notice.tsx";
export {
  default as ThemeSwitch,
  type ThemeSwitchProps,
} from "./ThemeSwitch/ThemeSwitch.island.tsx";
