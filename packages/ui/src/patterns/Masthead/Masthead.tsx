/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { MENU_ATTRIBUTE } from "../../runtime/menu.ts";

export interface MastheadBeat {
  href: string;
  name: string;
  line: string;
  current?: boolean;
}

export interface MastheadBeats {
  heading: string;
  label: string;
  links: readonly MastheadBeat[];
  all?: { href: string; label: string };
  open?: boolean;
}

export interface MastheadProps {
  home: string;
  name: string;
  localName?: { text: string; reading?: string };
  tools?: Child;
}

const CLIP = "Masthead-clip";

const TOWER = "190,380 214,168 298,168 322,380";
const FAR_WAVE =
  "M-20,372 C10,356 40,338 70,336 C110,334 150,356 190,384 C215,400 240,408 270,408 " +
  "C330,408 380,396 430,376 C470,360 500,352 532,350";
const CREST =
  "M-20,404 C24,394 62,362 92,326 C108,306 130,292 150,296 C164,299 168,312 158,320 " +
  "C146,330 140,348 146,366 C156,392 194,416 240,420 C300,424 340,440 396,438 " +
  "C450,436 492,404 532,372";
const TO_BOTTOM = " L532,532 L-20,532 Z";

export function MastheadMark(): JSX.Element {
  return (
    <svg class="Masthead-mark" viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <clipPath id={CLIP}>
          <circle cx="256" cy="256" r="236" />
        </clipPath>
      </defs>
      <g clip-path={`url(#${CLIP})`}>
        <rect class="Masthead-paper" x="0" y="0" width="512" height="512" />
        <path
          class="Masthead-line"
          d="M256,124 L-20,62 L-20,194 Z M256,124 L532,62 L532,194 Z"
          stroke-width="8"
          stroke-linejoin="round"
        />
        <polygon class="Masthead-ink" points="178,376 334,376 368,436 144,436" />
        <polygon class="Masthead-paper" points={TOWER} />
        <polygon class="Masthead-ink" points="207.9,222 304.1,222 315.9,326 196.1,326" />
        <polygon
          class="Masthead-crest Masthead-detail"
          points="256,240 290,308 222,308"
          stroke-width="11"
          stroke-linejoin="round"
        />
        <polygon class="Masthead-line" points={TOWER} stroke-width="8" stroke-linejoin="round" />
        <rect
          class="Masthead-paper Masthead-edge"
          x="222"
          y="104"
          width="68"
          height="46"
          stroke-width="10"
        />
        <path class="Masthead-line Masthead-detail" d="M256,104 V150" stroke-width="7" />
        <rect class="Masthead-ink" x="196" y="156" width="120" height="14" />
        <polygon class="Masthead-ink" points="202,106 256,60 310,106" />
        <path class="Masthead-line" d="M256,62 V36" stroke-width="9" stroke-linecap="round" />
        <path class="Masthead-paper" d={FAR_WAVE + TO_BOTTOM} />
        <path class="Masthead-line" d={FAR_WAVE} stroke-width="8" stroke-linecap="round" />
        <path class="Masthead-ink" d={CREST + TO_BOTTOM} />
        <path
          class="Masthead-ink"
          d={`M-20,478 C50,468 110,488 190,494 C290,502 400,500 532,456${TO_BOTTOM}`}
        />
        <path
          class="Masthead-crest"
          d={CREST}
          stroke-width="16"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </g>
      <circle class="Masthead-line" cx="256" cy="256" r="240" stroke-width="12" />
    </svg>
  );
}

export function BeatMenu(props: MastheadBeats): JSX.Element {
  const current = props.links.find((b) => b.current === true);
  return (
    <details class="Masthead-beats" {...{ [MENU_ATTRIBUTE]: "" }} open={props.open === true}>
      <summary class="Masthead-beat-button" aria-label={props.label}>
        {current?.name ?? props.heading}
        <svg class="Masthead-chevron" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1 L6 6 L11 1" />
        </svg>
      </summary>
      <div class="Masthead-beat-list">
        <span class="Masthead-beat-heading">{props.heading}</span>
        {props.links.map((b) => (
          <a
            class="Masthead-beat"
            href={b.href}
            {...(b.current === true ? { "aria-current": "true" } : {})}
          >
            <span class="Masthead-beat-name">{b.name}</span>
            <span class="Masthead-beat-line">{b.line}</span>
          </a>
        ))}
        {props.all === undefined ? null : (
          <a class="Masthead-beat-all" href={props.all.href}>
            {props.all.label}
          </a>
        )}
      </div>
    </details>
  );
}

export function Masthead(props: MastheadProps): JSX.Element {
  const { localName, tools } = props;
  return (
    <div class="Masthead">
      <a class="Masthead-home" href={props.home}>
        <MastheadMark />
        <span class="Masthead-name">{props.name}</span>
        {localName === undefined ? null : (
          <span class="Masthead-local">
            {localName.reading === undefined ? (
              localName.text
            ) : (
              <ruby>
                {localName.text}
                <rt>{localName.reading}</rt>
              </ruby>
            )}
          </span>
        )}
      </a>
      {tools === undefined ? null : <div class="Masthead-tools">{tools}</div>}
    </div>
  );
}
