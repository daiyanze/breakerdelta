/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { LighthouseShape } from "../Footer/Footer.tsx";

export interface WaveArtProps {
  seed: string;
  swell: number;
}

const W = 320;
const H = 180;
const HORIZON = 100;
const TOWER_SCALE = 0.13;
const LAYERS = [HORIZON, 118, 138, 158] as const;

export function seeded(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round = (n: number): number => Math.round(n * 10) / 10;

export function seaPath(base: number, amp: number, length: number, shift: number): string {
  const half = length / 2;
  let x = -length + (shift % length);
  const parts = [`M${round(x)} ${round(base)}`];
  parts.push(`Q${round(x + half / 2)} ${round(base - 2 * amp)} ${round(x + half)} ${round(base)}`);
  x += half;
  while (x < W + length) {
    x += half;
    parts.push(`T${round(x)} ${round(base)}`);
  }
  parts.push(`V${H + 20}H${round(-length)}Z`);
  return parts.join("");
}

export function WaveArt(props: WaveArtProps): JSX.Element {
  const next = seeded(props.seed);
  const swell = Math.min(1, Math.max(0, Number.isFinite(props.swell) ? props.swell : 0));
  const towerLeft = next() < 0.5;
  const towerX = towerLeft ? 40 + next() * 60 : W - 40 - next() * 60;
  const lightX = towerLeft ? 190 + next() * 90 : 40 + next() * 90;
  const lightY = 26 + next() * 30;
  const stars = Array.from({ length: 6 }, () => ({
    x: round(12 + next() * (W - 24)),
    y: round(8 + next() * (HORIZON - 40)),
    r: round(0.8 + next() * 0.9),
  })).filter((s) => Math.hypot(s.x - lightX, s.y - lightY) > 26 && Math.abs(s.x - towerX) > 14);
  const layers = LAYERS.map((base, i) => {
    const amp = (1.5 + swell * 9) * (0.45 + i * 0.25);
    const length = (W / (4 - i * 0.6)) * (0.8 + next() * 0.4) * (1 - swell * 0.3);
    return seaPath(base, amp, length, next() * length);
  });
  return (
    <svg
      class="WaveArt"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <rect class="WaveArt-sky" x="0" y="0" width={W} height={H} />
      <circle class="WaveArt-sun" cx={round(lightX)} cy={round(lightY)} r="15" />
      <path
        class="WaveArt-moon"
        d={`M${round(lightX)} ${round(lightY - 13)}a13 13 0 1 0 11 20a10 10 0 1 1 -11 -20Z`}
      />
      {stars.map((s) => (
        <circle class="WaveArt-star" cx={s.x} cy={s.y} r={s.r} />
      ))}
      <path
        class="WaveArt-rock"
        d={`M${round(towerX - 26)} ${HORIZON + 4}q6 -9 18 -10h16q12 1 18 10Z`}
      />
      <g
        class="WaveArt-tower"
        transform={`translate(${round(towerX - 120 * TOWER_SCALE)} ${HORIZON - 4}) scale(${TOWER_SCALE})`}
      >
        <LighthouseShape />
      </g>
      {layers.map((d, i) => (
        <path class="WaveArt-sea" data-layer={i} d={d} />
      ))}
    </svg>
  );
}
