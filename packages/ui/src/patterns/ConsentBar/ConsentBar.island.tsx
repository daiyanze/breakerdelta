/** @jsxImportSource dicranum */
import { effect, listen, onCleanup, onMount, signal } from "dicranum";
import { island } from "../../runtime/island.ts";
import {
  type Answer,
  asksNotToTrack,
  CHOICE_HREF,
  gaScriptUrl,
  readAnswer,
  writeAnswer,
} from "./consent.ts";

export interface ConsentBarProps {
  label: string;
  question: string;
  why: string;
  privacy: { href: string; label: string };
  allow: string;
  no: string;
  links: { ask: string; allowed: string; declined: string };
  measurementId: string;
  shown?: boolean;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

function loadGa(id: string): void {
  if (document.querySelector("script[data-consent-ga]")) return;
  window.dataLayer = window.dataLayer ?? [];
  const layer = window.dataLayer;
  function gtag(..._args: unknown[]) {
    // biome-ignore lint/complexity/noArguments: gtag reads the arguments object itself.
    layer.push(arguments);
  }
  gtag("js", new Date());
  gtag("config", id);
  const script = document.createElement("script");
  script.async = true;
  script.src = gaScriptUrl(id);
  script.dataset.consentGa = "";
  document.head.appendChild(script);
}

function dropGaCookies(): void {
  const labels = location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    const d = labels.slice(i).join(".");
    domains.push(`; domain=${d}`, `; domain=.${d}`);
  }
  for (const part of document.cookie.split(";")) {
    const name = part.split("=")[0]?.trim() ?? "";
    if (name !== "_ga" && !name.startsWith("_ga_") && name !== "_gid") continue;
    for (const domain of domains) document.cookie = `${name}=; max-age=0; path=/${domain}`;
  }
}

function ConsentBar(props: ConsentBarProps) {
  const shown = signal(props.shown === true);
  const answer = signal<Answer | null>(null);
  let bar: HTMLElement | null = null;
  let first: HTMLButtonElement | null = null;

  onMount(() => {
    if (props.shown === true) return;
    const kept = readAnswer(() => localStorage, Date.now());
    const refused = asksNotToTrack(navigator as Navigator & { globalPrivacyControl?: boolean });
    answer.value = kept;
    if (kept === "allow" && !refused) loadGa(props.measurementId);
    if (kept === null && !refused) shown.value = true;
  });

  effect(() => {
    const words =
      answer.value === "allow"
        ? props.links.allowed
        : answer.value === "no"
          ? props.links.declined
          : props.links.ask;
    const links = [...document.querySelectorAll<HTMLAnchorElement>(`a[href="${CHOICE_HREF}"]`)];
    const open = (event: Event) => {
      event.preventDefault();
      shown.value = true;
      requestAnimationFrame(() => first?.focus());
    };
    for (const link of links) {
      link.textContent = words;
      listen(link, "click", open);
    }
  });

  effect(() => {
    const root = document.documentElement;
    const el = bar;
    if (!shown.value || el === null || props.shown === true) {
      root.removeAttribute("data-consent-bar");
      root.style.removeProperty("--consent-bar-space");
      return;
    }
    const fit = () => root.style.setProperty("--consent-bar-space", `${el.offsetHeight}px`);
    fit();
    root.setAttribute("data-consent-bar", "");
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    onCleanup(() => watch.disconnect());
  });

  const choose = (value: Answer) => {
    writeAnswer(() => localStorage, value, Date.now());
    answer.value = value;
    shown.value = false;
    const refused = asksNotToTrack(navigator as Navigator & { globalPrivacyControl?: boolean });
    if (value === "allow" && !refused) loadGa(props.measurementId);
    if (value === "no") dropGaCookies();
  };

  return (
    <section
      class="ConsentBar"
      aria-label={props.label}
      ref={(el) => {
        bar = el;
      }}
      hidden={() => !shown.value}
    >
      <p class="ConsentBar-text">
        <strong>{props.question}</strong> {props.why}{" "}
        <a class="ConsentBar-privacy" href={props.privacy.href}>
          {props.privacy.label}
        </a>
      </p>
      <span class="ConsentBar-buttons">
        <button
          type="button"
          class="btn ConsentBar-button"
          aria-pressed={() => answer.value === "allow"}
          onClick={() => choose("allow")}
          ref={(el) => {
            first = el;
          }}
        >
          {props.allow}
        </button>
        <button
          type="button"
          class="btn ConsentBar-button"
          aria-pressed={() => answer.value === "no"}
          onClick={() => choose("no")}
        >
          {props.no}
        </button>
      </span>
    </section>
  );
}

export default island("ConsentBar", ConsentBar);
