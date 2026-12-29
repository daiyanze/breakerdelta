export const MENU_ATTRIBUTE = "data-menu";

export const OPEN_MENUS = `details[${MENU_ATTRIBUTE}][open]`;

export interface MenuElement {
  open: boolean;
  contains(other: unknown): boolean;
  querySelector(selector: "summary"): { focus(): void } | null;
}

export function closeMenus(
  menus: Iterable<MenuElement>,
  at: { focused?: unknown; inside?: unknown },
): number {
  let closed = 0;
  for (const menu of menus) {
    if (at.inside != null && menu.contains(at.inside)) continue;
    const held = at.focused != null && menu.contains(at.focused);
    menu.open = false;
    closed += 1;
    if (held) menu.querySelector("summary")?.focus();
  }
  return closed;
}

export interface MenuPage {
  activeElement: unknown;
  querySelectorAll(selector: string): Iterable<MenuElement>;
  addEventListener(
    type: "keydown" | "click",
    listener: (event: { key?: string; target: unknown }) => void,
  ): void;
}

export function watchMenus(page: MenuPage): void {
  page.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeMenus(page.querySelectorAll(OPEN_MENUS), { focused: page.activeElement });
  });
  page.addEventListener("click", (event) => {
    closeMenus(page.querySelectorAll(OPEN_MENUS), { inside: event.target });
  });
}
