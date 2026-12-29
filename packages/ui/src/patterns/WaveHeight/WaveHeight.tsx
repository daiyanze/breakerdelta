/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";

export interface WaveHeightPart {
  name: string;
  text: string;
}

export interface WaveHeightProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  parts: readonly WaveHeightPart[];
  chart: {
    label: string;
    first: string;
    second: string;
  };
  caption: string;
}

const LEFT = 20;
const RIGHT = 500;
const BASE = 160;
const HALF = 120;
const RISE = 140;
const START = 200;

const yAt = (x: number) => BASE - RISE * 0.5 ** ((x - LEFT) / HALF);
const round = (n: number) => Math.round(n * 10) / 10;

const CURVE = Array.from(
  { length: (RIGHT - LEFT) / 10 + 1 },
  (_, k) => `${k === 0 ? "M" : "L"}${LEFT + k * 10},${round(yAt(LEFT + k * 10))}`,
).join(" ");

const MARKS = [0, 1, 2].map((n) => ({
  x: LEFT + n * HALF,
  y: round(yAt(LEFT + n * HALF)),
  height: START / 2 ** n,
}));

function DecayChart(props: WaveHeightProps["chart"]): JSX.Element {
  const [start, one, two] = MARKS as [(typeof MARKS)[0], (typeof MARKS)[0], (typeof MARKS)[0]];
  return (
    <svg class="WaveHeight-chart" viewBox="0 0 520 196" role="img" aria-label={props.label}>
      <path class="WaveHeight-area" d={`${CURVE} L${RIGHT},${BASE} L${LEFT},${BASE} Z`} />
      <path class="WaveHeight-curve" stroke-width="3.5" d={CURVE} />
      <path class="WaveHeight-axis" stroke-width="2.5" d={`M${LEFT},${BASE} H${RIGHT}`} />
      <path
        class="WaveHeight-guide"
        stroke-width="1.5"
        d={`M${one.x},${one.y} V${BASE} M${two.x},${two.y} V${BASE}`}
      />
      <circle class="WaveHeight-start" cx={start.x} cy={start.y} r="6" />
      <circle class="WaveHeight-mark" cx={one.x} cy={one.y} r="6" />
      <circle class="WaveHeight-mark" cx={two.x} cy={two.y} r="6" />
      {MARKS.map((m) => (
        <text class="WaveHeight-height" x={m.x + 14} y={m.y - 4} font-size="22">
          {m.height}
        </text>
      ))}
      <text class="WaveHeight-time" x={one.x} y="186" text-anchor="middle" font-size="20">
        {props.first}
      </text>
      <text class="WaveHeight-time" x={two.x} y="186" text-anchor="middle" font-size="20">
        {props.second}
      </text>
    </svg>
  );
}

export function WaveHeight(props: WaveHeightProps): JSX.Element {
  return (
    <Band
      id={props.id}
      {...(props.anchor === undefined ? {} : { anchor: props.anchor })}
      name={props.name}
      {...(props.note === undefined ? {} : { note: props.note })}
    >
      <div class="WaveHeight">
        <dl class="WaveHeight-parts">
          {props.parts.map((p) => (
            <div class="WaveHeight-part">
              <dt class="WaveHeight-name">{p.name}</dt>
              <dd class="WaveHeight-text">{p.text}</dd>
            </div>
          ))}
        </dl>
        <DecayChart {...props.chart} />
        <p class="WaveHeight-caption">{props.caption}</p>
      </div>
    </Band>
  );
}
