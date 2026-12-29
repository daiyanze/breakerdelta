import { plan } from "dicranum/jsx-runtime";
import { Window } from "happy-dom";

const NAMES = [
  "window",
  "document",
  "location",
  "navigator",
  "Node",
  "Element",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLSelectElement",
  "HTMLTextAreaElement",
  "SVGElement",
  "Event",
] as const;

export function enterDom(over: Partial<Record<(typeof NAMES)[number], unknown>> = {}) {
  const window = new Window({ url: "https://x.test/topic/x?q=1#y" });
  const saved = NAMES.map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  );
  for (const name of NAMES) {
    const value = name in over ? over[name] : name === "window" ? window : window[name];
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  const server = { ...plan };
  Object.assign(plan, { make: null, later: null });
  const root = document.createElement("div");
  document.body.append(root);
  return {
    root,
    leave() {
      Object.assign(plan, server);
      for (const [name, descriptor] of saved) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, name);
        else Object.defineProperty(globalThis, name, descriptor);
      }
    },
  };
}

export async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}
