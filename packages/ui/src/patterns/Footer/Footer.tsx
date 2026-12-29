/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { BREAKER } from "../Mascot/breaker.tsx";
import { DELTA } from "../Mascot/delta.tsx";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";

export interface FooterLink {
  href: string;
  label: string;
  rel?: string;
}

export interface FooterColumn {
  title: string;
  links: readonly FooterLink[];
}

export interface FooterBrand {
  name: string;
  line: string;
}

export type FooterSubscribe = Omit<SubscribeFormProps, "id">;

export interface FooterBeat {
  href: string;
  name: string;
  line: string;
}

export interface FooterBeats {
  title: string;
  links: readonly FooterBeat[];
  all?: FooterBeat;
}

export interface FooterProps {
  id?: string;
  subscribe?: FooterSubscribe;
  anchor?: string;
  navLabel: string;
  brand?: FooterBrand;
  columns: readonly FooterColumn[];
  art: string;
  notes: readonly string[];
  barLinks?: readonly FooterLink[];
  beats?: FooterBeats;
}

function SisterBeats(props: FooterBeats & { id: string }): JSX.Element {
  const items = props.all === undefined ? props.links : [...props.links, props.all];
  return (
    <section class="Footer-beats" aria-labelledby={props.id}>
      <h2 class="Footer-beats-title" id={props.id}>
        {props.title}
      </h2>
      <ul class="Footer-beats-list">
        {items.map((b) => (
          <li class="Footer-beat">
            <a class="Footer-beat-name" href={b.href}>
              {b.name}
            </a>
            <p class="Footer-beat-line">{b.line}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const LAMP = { x: 120, y: -256 } as const;

export function LighthouseShape(): JSX.Element {
  return (
    <>
      <rect
        class="Footer-stone Footer-edge"
        stroke-width="3"
        x="62"
        y="-12"
        width="116"
        height="12"
      />
      <polygon class="Footer-paper" points="74,-12 92,-232 148,-232 166,-12" />
      <polygon class="Footer-red" points="77.6,-56 86.24,-161.6 153.76,-161.6 162.4,-56" />
      <path class="Footer-delta" stroke-width="5" d="M120 -138L142 -76H98Z" />
      <path class="Footer-door" d="M111 -12v-18a9 9 0 0 1 18 0v18z" />
      <polygon class="Footer-line" stroke-width="3.5" points="74,-12 92,-232 148,-232 166,-12" />
      <rect
        class="Footer-lamp Footer-edge"
        stroke-width="3.5"
        x="98"
        y="-278"
        width="44"
        height="40"
      />
      <path class="Footer-line" stroke-width="2.5" d="M112 -278v40M128 -278v40" />
      <rect
        class="Footer-solid Footer-edge"
        stroke-width="2"
        x="76"
        y="-238"
        width="88"
        height="8"
      />
      <path
        class="Footer-line"
        stroke-width="2.8"
        d="M76 -250h88M76 -238v-12M94 -238v-12M111 -238v-12M129 -238v-12M146 -238v-12M164 -238v-12"
      />
      <polygon
        class="Footer-red Footer-edge"
        stroke-width="3.5"
        points="89,-278 120,-326 151,-278"
      />
      <path class="Footer-line" stroke-width="4" d="M120 -326v-16" />
      <circle class="Footer-door" cx="120" cy="-344" r="4.5" />
    </>
  );
}

export const SHORE = {
  width: 1440,
  height: 200,
  ledge: 128,
  crown: 73,
  towerX: 1172,
  towerScale: 0.72,
  startRise: 18,
  endRise: 54,
} as const;

export const SHORE_LAMP = {
  x: SHORE.towerX + (LAMP.x - 120) * SHORE.towerScale,
  y: SHORE.crown + LAMP.y * SHORE.towerScale,
} as const;

const SEAT_SINK = 1.5;
const CAT = { middle: 50, foot: 108, x: 926, scale: 0.88 } as const;
const GULL = { middle: 50, foot: 116.5, x: 1012, scale: 0.7 } as const;
const CAT_ASLEEP = { middle: 57, foot: 78, x: 918, scale: 0.62 } as const;
const GULL_ASLEEP = { middle: 66, foot: 93.5, x: 1000, scale: 0.6 } as const;

function seat(m: { middle: number; foot: number; x: number; scale: number }): string {
  const x = m.x - m.middle * m.scale;
  const y = SHORE.ledge + SEAT_SINK - m.foot * m.scale;
  return `translate(${x} ${y}) scale(${m.scale})`;
}

function Roosting(): JSX.Element {
  return (
    <>
      <path
        class="Mascot-fill-line Mascot-stroke-line"
        stroke-width="2"
        stroke-linejoin="round"
        d="M100,72 L121,75 L104,87 Z"
      />
      <path
        class="Mascot-fill-white Mascot-stroke-line"
        stroke-width="2.5"
        stroke-linejoin="round"
        d="M24,44 C24,34 32,30 40,30 C50,30 55,38 55,46 C62,47 70,48 76,50 C94,55 105,66 111,76 C99,92 71,98 53,95 C39,92 31,86 30,74 C29,66 30,60 32,56 C27,54 24,50 24,44 Z"
      />
      <path
        class="Mascot-fill-wing Mascot-stroke-line"
        stroke-width="2.5"
        stroke-linejoin="round"
        d="M52,66 C66,58 86,64 100,78 C84,86 62,84 52,66 Z"
      />
      <path class="Mascot-fill-line" d="M100,78 C96,74 91,71 86,69 L88,82 Z" />
      <path
        class="Mascot-stroke-line"
        stroke-width="1.5"
        stroke-linecap="round"
        d="M64,70 q7,5 14,3"
      />
      <path
        class="Mascot-fill-sun Mascot-stroke-line"
        stroke-width="2.5"
        stroke-linejoin="round"
        d="M26,41 L12,46.5 L27,51 Z"
      />
      <circle class="Mascot-fill-red" cx="18" cy="48" r="1.6" />
      <path
        class="Mascot-stroke-line"
        stroke-width="1.8"
        stroke-linecap="round"
        d="M33.5,41 q3.5,3.2 7,0"
      />
      <circle class="Mascot-fill-pink" cx="35" cy="50" r="3.2" />
      <path
        class="Footer-zed"
        stroke-width="2"
        d="M52,20 h7 l-7,8 h7 M66,4 h9 l-9,10 h9 M84,-16 h11 l-11,12 h11"
      />
    </>
  );
}

function Shore(props: { label: string }): JSX.Element {
  const lamp = `${SHORE_LAMP.x},${SHORE_LAMP.y}`;
  return (
    <svg
      class="Footer-shore"
      viewBox={`0 0 ${SHORE.width} ${SHORE.height}`}
      role="img"
      aria-label={props.label}
    >
      <g class="Footer-beams">
        <polygon points={`${lamp} -2400,145 -2400,290`} />
        <polygon points={`${lamp} 3600,-340 3600,-250`} />
      </g>
      <path
        class="Footer-foam"
        stroke-width="3"
        d="M452 176q14 -12 30 -2M560 150q20 -16 44 -2M604 168q14 -10 30 0M676 176q18 -14 40 -2M770 152q16 -12 34 -2M1396 118q16 -10 34 0"
      />
      <path
        class="Footer-rock"
        d="M556 200L566 172L584 158L612 156L630 170L640 200Z M462 200L470 186L486 180L500 188L506 200Z"
      />
      <path
        class="Footer-rock"
        d={`M0 200V${SHORE.height - SHORE.startRise}L48 172L96 178L150 166L212 174L250 162L300 176L372 170L420 184L520 180L600 188L690 182L724 160L770 164L800 142L838 148L860 ${SHORE.ledge}L1040 ${SHORE.ledge}L1052 96L1086 90L1100 ${SHORE.crown}L1246 ${SHORE.crown}L1262 90L1318 94L1340 116L1392 122L1440 ${SHORE.height - SHORE.endRise}V200Z`}
      />
      <path
        class="Footer-rock-face"
        d="M724 160L770 164L800 142L838 148L860 128L905 128L880 150L842 168L800 166L770 184Z M1040 128L1052 96L1086 90L1100 73L1150 73L1120 100L1092 110L1078 136Z M1262 90L1318 94L1340 116L1300 112Z M150 166L212 174L250 162L300 176L262 184L206 186Z M566 172L584 158L612 156L596 170Z"
      />
      <path
        class="Footer-rock-crack"
        stroke-width="2"
        d="M905 128L930 160L990 172M1120 100L1160 130L1150 168M1246 73L1230 112L1270 150M300 176L330 192M1340 116L1352 160"
      />
      <g
        transform={`translate(${SHORE.towerX - 120 * SHORE.towerScale} ${SHORE.crown}) scale(${SHORE.towerScale})`}
      >
        <LighthouseShape />
      </g>
      <mask id="Footer-by-day" class="Footer-mask">
        <rect class="Footer-day" y={-SHORE.height} width={SHORE.width} height={SHORE.height * 2} />
      </mask>
      <mask id="Footer-by-night" class="Footer-mask">
        <rect
          class="Footer-night"
          y={-SHORE.height}
          width={SHORE.width}
          height={SHORE.height * 2}
        />
      </mask>
      <g mask="url(#Footer-by-day)">
        <g class="Footer-watcher" transform={seat(CAT)}>
          {DELTA.behind.shapes()}
        </g>
        <g class="Footer-watcher" transform={seat(GULL)}>
          {BREAKER.behind.shapes()}
        </g>
      </g>
      <g mask="url(#Footer-by-night)">
        <g class="Footer-watcher" transform={seat(CAT_ASLEEP)}>
          {DELTA["curled-up"].shapes()}
        </g>
        <g class="Footer-watcher" transform={seat(GULL_ASLEEP)}>
          <Roosting />
        </g>
      </g>
    </svg>
  );
}

export const SEA = {
  height: 215,
  drift: 600,
  swells: [
    {
      top: 12,
      rise: 1.6,
      period: 40,
      shift: 0,
      crest: { drop: 8, length: 10, stroke: 1.2, count: 9 },
    },
    {
      top: 30,
      rise: 3,
      period: 75,
      shift: 30,
      crest: { drop: 12, length: 18, stroke: 1.6, count: 7 },
    },
    {
      top: 56,
      rise: 5.5,
      period: 120,
      shift: 50,
      crest: { drop: 18, length: 30, stroke: 2, count: 5 },
    },
    {
      top: 94,
      rise: 9,
      period: 200,
      shift: 20,
      crest: { drop: 26, length: 46, stroke: 2.6, count: 3 },
    },
    {
      top: 146,
      rise: 14,
      period: 300,
      shift: 120,
      crest: { drop: 34, length: 70, stroke: 3.2, count: 2 },
    },
  ],
} as const;

type Swell = (typeof SEA.swells)[number];

function swellPath(s: Swell): string {
  let d = `M0 ${s.top}`;
  for (let x = 0; x < SEA.drift; x += s.period) {
    d += `Q${x + s.period / 4} ${s.top - s.rise} ${x + s.period / 2} ${s.top}T${x + s.period} ${s.top}`;
  }
  return `${d}V${SEA.height}H0Z`;
}

function crestPath(s: Swell, n: number): string {
  const c = s.crest;
  const step = SEA.drift / c.count;
  let d = "";
  for (let i = 0; i < c.count; i += 1) {
    const x = Math.round(i * step + ((i * 53 + n * 97) % Math.max(1, step - c.length)));
    const y = s.top + c.drop + (i % 3) * c.stroke * 2;
    d += `M${x} ${y}q${c.length / 2} ${-c.stroke * 1.2} ${c.length} 0`;
  }
  return d;
}

function Sea(props: { id: string }): JSX.Element {
  return (
    <svg class="Footer-swells" aria-hidden="true">
      <defs>
        {SEA.swells.map((s, i) => (
          <pattern
            id={`${props.id}-${i}`}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${s.shift} 0)`}
            width={SEA.drift}
            height={SEA.height}
          >
            <path class={`Footer-water Footer-water-${i + 1}`} d={swellPath(s)} />
            <path class="Footer-crest" stroke-width={s.crest.stroke} d={crestPath(s, i)} />
          </pattern>
        ))}
      </defs>
      <rect class="Footer-water Footer-water-0" width="100%" height="100%" />
      {SEA.swells.map((_, i) => (
        <rect
          class={`Footer-swell Footer-swell-${i + 1}`}
          x={-SEA.drift}
          width="400%"
          height="100%"
          fill={`url(#${props.id}-${i})`}
        />
      ))}
    </svg>
  );
}

function Decor(): JSX.Element {
  return (
    <svg class="Footer-decor" viewBox="0 0 300 120" aria-hidden="true">
      <path
        class="Footer-cloud"
        stroke-width="2.5"
        d="M150,90 h120 a16,16 0 0 0 -6,-30 a26,26 0 0 0 -48,-10 a20,20 0 0 0 -36,10 a16,16 0 0 0 -30,30 Z"
      />
      <path class="Footer-moon" d="M200,30 a26,26 0 1 0 22,40 a20,20 0 1 1 -22,-40 Z" />
      <path
        class="Footer-star"
        d="M60,35 q0.9,4.1 5,5 q-4.1,0.9 -5,5 q-0.9,-4.1 -5,-5 q4.1,-0.9 5,-5 Z M120,92 q0.7,3.3 4,4 q-3.3,0.7 -4,4 q-0.7,-3.3 -4,-4 q3.3,-0.7 4,-4 Z"
      />
      <circle class="Footer-star" cx="30" cy="90" r="1.6" />
      <circle class="Footer-star" cx="150" cy="20" r="1.6" />
      <circle class="Footer-star" cx="262" cy="106" r="1.4" />
    </svg>
  );
}

function Glint(): JSX.Element {
  return (
    <svg class="Footer-glint" viewBox="-50 0 100 120" aria-hidden="true">
      <path
        stroke-width="3"
        d="M-20 6h40M-30 22h60M-38 44h34M6 44h30M-46 74h56M20 74h22M-50 112h50M10 112h40"
      />
    </svg>
  );
}

function Boat(): JSX.Element {
  return (
    <svg class="Footer-boat" viewBox="-42 -62 84 80" aria-hidden="true">
      <g class="Footer-bob">
        <path class="Footer-line" stroke-width="3" d="M0,0 L0,-58" />
        <polygon class="Footer-red" points="5,-54 5,-8 40,-8" />
        <polygon class="Footer-paper Footer-edge" stroke-width="2.5" points="-5,-44 -5,-8 -28,-8" />
        <path
          class="Footer-solid Footer-edge"
          stroke-width="1.5"
          d="M-38,-2 L38,-2 L26,14 L-26,14 Z"
        />
      </g>
    </svg>
  );
}

export function Footer(props: FooterProps): JSX.Element {
  const form = props.subscribe;
  const id = props.id ?? "footer";
  const fieldId = `${id}-email`;
  const beatsId = `${id}-beats`;
  const groupId = `${id}-group`;
  const seaId = `${id}-sea`;
  const columns = props.columns.filter((c) => c.links.length > 0);
  const lead = props.brand !== undefined || form !== undefined;
  return (
    <footer class="Footer">
      {props.beats === undefined ? null : <SisterBeats id={beatsId} {...props.beats} />}
      <div class="Footer-text">
        <div class="Footer-columns" {...(lead ? {} : { "data-bare": true })}>
          {lead ? (
            <div class="Footer-lead">
              {props.brand === undefined ? null : (
                <div class="Footer-brand">
                  <p class="Footer-brand-name">{props.brand.name}</p>
                  <p class="Footer-brand-line">{props.brand.line}</p>
                </div>
              )}
              {form === undefined ? null : (
                <div
                  class="Footer-top"
                  {...(props.anchor === undefined ? {} : { id: props.anchor })}
                >
                  <SubscribeForm id={fieldId} {...form} />
                </div>
              )}
            </div>
          ) : null}
          <nav class="Footer-nav" aria-label={props.navLabel}>
            {columns.map((c, i) => (
              <section class="Footer-group" aria-labelledby={`${groupId}-${i}`}>
                <h2 class="Footer-group-title" id={`${groupId}-${i}`}>
                  {c.title}
                </h2>
                <ul class="Footer-group-list">
                  {c.links.map((l) => (
                    <li>
                      <a
                        class="Footer-link"
                        href={l.href}
                        {...(l.rel === undefined ? {} : { rel: l.rel })}
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
        </div>
        <div class="Footer-notes">
          {props.notes.map((n) => (
            <span class="Footer-note">{n}</span>
          ))}
          {(props.barLinks ?? []).map((l) => (
            <a class="Footer-bar-link Footer-note" href={l.href}>
              {l.label}
            </a>
          ))}
        </div>
      </div>
      <div class="Footer-scene">
        <Decor />
        <div class="Footer-sea" aria-hidden="true">
          <Sea id={seaId} />
          <Glint />
          <Boat />
        </div>
        <Shore label={props.art} />
      </div>
    </footer>
  );
}
