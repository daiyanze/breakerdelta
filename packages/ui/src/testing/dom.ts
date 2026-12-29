/**
 * A document for a test that runs an island as the browser does: happy-dom's
 * window under the names the island and dicranum read. `leave` puts back what
 * was there, so the server tests in the same process still have none.
 */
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

/** Enters the document; `over` stands in for some of its names. */
export function enterDom(over: Partial<Record<(typeof NAMES)[number], unknown>> = {}) {
  const window = new Window({ url: "https://x.test/topic/x?q=1#y" });
  const saved = NAMES.map(
    (name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
  );
  for (const name of NAMES) {
    const value = name in over ? over[name] : name === "window" ? window : window[name];
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
  // The server's renderer is in this process too, and keeps JSX for later (`Document.tsx`): not here.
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

/** Lets what waits for the end of the current task run: `onMount`, a promise's answer. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}
