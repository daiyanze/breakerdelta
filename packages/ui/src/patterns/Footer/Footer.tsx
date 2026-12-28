/** @jsxImportSource preact */
/**
 * The footer every public page ends with (#111). Its words come first and
 * its picture last (owner, 2026-12-28: "把 footer 的文字提上面，然后底部
 * 追加插画"): on the page's own ground the site's name with one line about
 * it and the subscribe form, beside them the links in columns by subject,
 * each a titled list read downwards (owner, 2026-12-19), then the short
 * notes and the links that belong to no column (the cookie choice).
 *
 * Under them, as the last thing on the page, the shore (owner, 2026-12-28,
 * from the mockups the owner chose, "在海岸边看海"): Delta and Breaker sit
 * on a reef with their backs to us and look at the sea; the lighthouse
 * stands on the reef beside them. The sea is seen from the shore: a level
 * horizon, then swells that grow wider, taller and deeper in colour the
 * nearer they are, a small sailboat far out. The light theme draws the day
 * (a cloud), the dark theme the night (the moon and stars, the moon's light
 * on the water, the lamp's beam over the sea).
 *
 * The form is left out when the page passes none: the site hides it when
 * no delivery method is set up (#81), and the landing page has its own
 * (owner, 2026-12-27). The form and its answers are `SubscribeForm` (#145),
 * an island; the rest is not, the motion is CSS only. Styles: `Footer.css`.
 */
import type { VNode } from "preact";
import { useId } from "preact/hooks";
import { LAMP } from "../LandingHero/scene.tsx";
import { BREAKER } from "../Mascot/breaker.tsx";
import { DELTA } from "../Mascot/delta.tsx";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";

export interface FooterLink {
  href: string;
  /** The link's text, in the page's language. */
  label: string;
  /** The link's `rel`, for one that leaves the site: `me` on the project's own account elsewhere. */
  rel?: string;
}

/** One subject's links: a title and the list under it. */
export interface FooterColumn {
  /** The column's title: "Read", "Subscribe", "About". */
  title: string;
  /** Its links, read downwards. A column with none is left out. */
  links: readonly FooterLink[];
}

/** The site's name and one line about it, before the columns. */
export interface FooterBrand {
  name: string;
  line: string;
}

/**
 * The subscribe form (`SubscribeForm`): where it posts, its texts, and the
 * server's answer to the last post if this page is one. The field's id is
 * the footer's own.
 */
export type FooterSubscribe = Omit<SubscribeFormProps, "id">;

/** A beat in the footer's "Sister beats" list (#491), or the "All beats" entry after them. */
export interface FooterBeat {
  href: string;
  /** Its name, in the page's language where it has one. */
  name: string;
  /** One line on what it watches. */
  line: string;
}

/**
 * The "Sister beats" list (`design/landing/BeatSite.dc.html`, ADR 0026
 * section 11, #491): the project's other beats, then "All beats".
 */
export interface FooterBeats {
  /** The list's heading: "Sister beats". */
  title: string;
  /** The other beats; never this site's own. */
  links: readonly FooterBeat[];
  /** The page that lists every beat. */
  all?: FooterBeat;
}

export interface FooterProps {
  /** The subscribe form; left out when the site sends no email. */
  subscribe?: FooterSubscribe;
  /**
   * An id for the block that holds the form, so a link elsewhere on the page
   * (the masthead's subscribe action) can jump to it. A page has one footer;
   * the catalog, which shows several, leaves it out.
   */
  anchor?: string;
  /** The links' landmark name: "Footer". */
  navLabel: string;
  /** The site's name and its line, before the columns; left out, the columns take the row. */
  brand?: FooterBrand;
  /** The links, in columns by subject. */
  columns: readonly FooterColumn[];
  /** The illustration's accessible name. */
  art: string;
  /**
   * The short lines under the columns, the first at the start and the rest
   * after it, by the links: "© 2026 Breaker Delta", "Breaker Delta is open source." (#519).
   */
  notes: readonly string[];
  /** Links after the notes that belong to no column: the cookie choice (#155). */
  barLinks?: readonly FooterLink[];
  /** The "Sister beats" list above the footer's own words (#491); left out on a site with none. */
  beats?: FooterBeats;
}

function SisterBeats(props: FooterBeats & { id: string }): VNode {
  const items = props.all === undefined ? props.links : [...props.links, props.all];
  return (
    <section class="Footer-beats" aria-labelledby={props.id}>
      <h2 class="Footer-beats-title" id={props.id}>
        {props.title}
      </h2>
      <ul class="Footer-beats-list">
        {items.map((b) => (
          <li key={b.href} class="Footer-beat">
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

/**
 * The lighthouse, seen level from the sea (owner, 2026-12-13). It is the
 * landing page's lighthouse (`LandingHero/scene.tsx`) in that drawing's
 * own units and measures, so the two are one design: the tower 46 a side
 * at its foot and 28 at the gallery, the red band from 0.2 to 0.68 of its
 * height with the delta on it, the railed gallery, the lamp and the red
 * roof with its ball. The landing page looks down on it, so its rings are
 * ellipses there; here they are straight.
 *
 * The shapes are in the landing page's units: its foot at y 0, its middle
 * at x 120, the lamp at `LAMP` (`LandingHero/scene.tsx`), the ball on its roof at y -348.
 * Its paint is `Footer.css`'s classes, so another picture that draws it
 * (`WaveArt`, ADR 0031 section 5) gets the same tower, not a second design.
 */
export function LighthouseShape(): VNode {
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

/**
 * The shore's drawing: a box of 1440 × 200 units (`FOOTER_SCENE.shoreWidth`,
 * `shoreHeight`; one unit a pixel from the two-column breakpoint), the
 * page's bottom edge at y 200. The reef's ends are `startRise` and
 * `endRise` high, where `Footer.css` carries it on to the window's edges.
 */
export const SHORE = {
  width: 1440,
  height: 200,
  /** The flat rock Delta and Breaker sit on. */
  ledge: 128,
  /** The rock the lighthouse stands on, and the tower's middle. */
  crown: 73,
  towerX: 1172,
  towerScale: 0.72,
  /** The reef's height at the box's two ends. */
  startRise: 18,
  endRise: 54,
} as const;

/** The lamp's middle in the shore's units: the beams start and turn there. */
export const SHORE_LAMP = {
  x: SHORE.towerX + (LAMP.x - 120) * SHORE.towerScale,
  y: SHORE.crown + LAMP.y * SHORE.towerScale,
} as const;

/**
 * Where a mascot's drawing touches the ground, in its own units, and how
 * it is placed on the ledge: its middle, and its scale. Each sinks
 * `SEAT_SINK` units into the rock, so no line of sea shows under it (owner,
 * 2026-12-28: "猫和海鸥没有完全站在礁石表面上，现在有缝隙").
 */
const SEAT_SINK = 1.5;
const CAT = { middle: 50, foot: 108, x: 926, scale: 0.88 } as const;
const GULL = { middle: 50, foot: 116.5, x: 1012, scale: 0.7 } as const;
/**
 * At night the two are asleep (owner, 2026-12-28: "页脚 深色模式的两只动物需要
 * 改成睡眠姿态"): Delta curled up (`Mascot`'s `curled-up`) and Breaker roosting.
 * A round body touches the flat ledge at one point, so these sink deeper.
 */
const CAT_ASLEEP = { middle: 57, foot: 78, x: 918, scale: 0.62 } as const;
const GULL_ASLEEP = { middle: 66, foot: 93.5, x: 1000, scale: 0.6 } as const;

function seat(m: { middle: number; foot: number; x: number; scale: number }): string {
  const x = m.x - m.middle * m.scale;
  const y = SHORE.ledge + SEAT_SINK - m.foot * m.scale;
  return `translate(${x} ${y}) scale(${m.scale})`;
}

/**
 * Breaker asleep on the rock, for the night: the gull's side view from
 * `Mascot` (`breaker.tsx`, `Body` and `Beak`, in the same units) sitting on
 * its legs, the eye shut, and three small z's rising from its head. The
 * footer's own drawing: the mascot's poses are board 33's and have none
 * asleep. Painted by `Mascot.css`'s classes, as the poses are.
 */
function Roosting(): VNode {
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

/**
 * The reef with the lighthouse on it, and Delta and Breaker on the ledge
 * with their backs to us (`Mascot`'s `behind` drawings, painted by
 * `Mascot.css`) by day, and asleep there at night. Both pairs are drawn,
 * each under a mask `Footer.css` fills in one theme only. The beams are drawn first, so the tower stands over them.
 */
function Shore(props: { label: string }): VNode {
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

/**
 * The sea from the shore: under a level horizon five swells, each a strip
 * with a wave for its top edge, the far ones low and close together and
 * the near ones tall and wide, with short crests that grow the same way.
 * Each is one tile `SEA.drift` wide, repeated, so a strip can drift one
 * tile and start again without a seam; every period divides the tile.
 */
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

/** The crests of one swell: short arcs spread over the tile, none across its edge. */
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

function Sea(props: { id: string }): VNode {
  return (
    <svg class="Footer-swells" aria-hidden="true">
      <defs>
        {SEA.swells.map((s, i) => (
          <pattern
            key={s.top}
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
      {SEA.swells.map((s, i) => (
        <rect
          key={s.top}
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

/** The sky's own things: a cloud by day; the moon and a few stars by night (`Footer.css` shows one set). */
function Decor(): VNode {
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

/** The moon's light on the water, at night only: dashes that widen toward the shore. */
function Glint(): VNode {
  return (
    <svg class="Footer-glint" viewBox="-50 0 100 120" aria-hidden="true">
      <path
        stroke-width="3"
        d="M-20 6h40M-30 22h60M-38 44h34M6 44h30M-46 74h56M20 74h22M-50 112h50M10 112h40"
      />
    </svg>
  );
}

/** The sailboat (board 01's drawing), in its own box of 84 × 80 units, the waterline at y 0. */
function Boat(): VNode {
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

export function Footer(props: FooterProps): VNode {
  const form = props.subscribe;
  // Ties the label to its field, unique per footer on the page (the catalog shows several).
  const id = useId();
  const fieldId = `footer-email-${id}`;
  const beatsId = `footer-beats-${id}`;
  const groupId = `footer-group-${id}`;
  const seaId = `footer-sea-${id}`;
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
              <section key={c.title} class="Footer-group" aria-labelledby={`${groupId}-${i}`}>
                <h2 class="Footer-group-title" id={`${groupId}-${i}`}>
                  {c.title}
                </h2>
                <ul class="Footer-group-list">
                  {c.links.map((l) => (
                    <li key={l.href}>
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
            <span key={n} class="Footer-note">
              {n}
            </span>
          ))}
          {(props.barLinks ?? []).map((l) => (
            <a key={l.href} class="Footer-bar-link Footer-note" href={l.href}>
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
