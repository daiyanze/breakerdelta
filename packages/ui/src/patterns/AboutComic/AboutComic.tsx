/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export interface AboutPanel {
  title: string;
  text: string;
  art: string;
}

export interface AboutComicProps {
  echo: AboutPanel;
  wave: AboutPanel;
}

function Sea(): JSX.Element {
  const swell = " t30,0".repeat(9);
  return (
    <>
      <path class="AboutComic-sea" d={`M0,152 q15,-9 30,0${swell} V200 H0 Z`} />
      <path class="AboutComic-foam" stroke-width="2" d={`M0,176 q15,-7 30,0${swell}`} />
    </>
  );
}

function EchoArt(props: { label: string }): JSX.Element {
  return (
    <svg class="AboutComic-art" viewBox="0 0 300 200" role="img" aria-label={props.label}>
      <circle class="AboutComic-faint" stroke-width="2" cx="150" cy="104" r="40" />
      <circle class="AboutComic-ring" stroke-width="2" cx="150" cy="104" r="24" />
      <circle class="AboutComic-ink" cx="150" cy="104" r="9" />
      <path class="AboutComic-line" stroke-width="2.5" d="M232,46 q8,-9 16,0 q8,-9 16,0" />
      <Sea />
    </svg>
  );
}

const SLABS = [
  { x: 108, y: 140, w: 84, fill: "blue" },
  { x: 114.5, y: 126, w: 74, fill: "sky" },
  { x: 121, y: 112, w: 64, fill: "blue" },
  { x: 127.5, y: 98, w: 54, fill: "sky" },
  { x: 134, y: 84, w: 44, fill: "blue" },
  { x: 140.5, y: 70, w: 34, fill: "red" },
] as const;

function WaveArt(props: { label: string }): JSX.Element {
  return (
    <svg class="AboutComic-art" viewBox="0 0 300 200" role="img" aria-label={props.label}>
      <circle class="AboutComic-ring" stroke-width="2" cx="70" cy="70" r="30" />
      <circle class="AboutComic-ink" cx="70" cy="70" r="9" />
      <circle class="AboutComic-ring" stroke-width="2" cx="232" cy="70" r="30" />
      <circle class="AboutComic-hollow" stroke-width="2.5" cx="232" cy="70" r="8" />
      <path
        class="AboutComic-path"
        stroke-width="2"
        d="M104,84 C122,96 128,104 134,118 M198,84 C180,96 174,104 168,118"
      />
      {SLABS.map((s) => (
        <rect class={`AboutComic-${s.fill}`} x={s.x} y={s.y} width={s.w} height="11" rx="5.5" />
      ))}
      <Sea />
    </svg>
  );
}

function Panel(props: { panel: AboutPanel; art: JSX.Element }): JSX.Element {
  return (
    <li class="AboutComic-panel">
      {props.art}
      <h2 class="AboutComic-title">{props.panel.title}</h2>
      <p class="AboutComic-text">{props.panel.text}</p>
    </li>
  );
}

export function AboutComic(props: AboutComicProps): JSX.Element {
  const { echo, wave } = props;
  return (
    <ol class="AboutComic">
      <Panel panel={echo} art={<EchoArt label={echo.art} />} />
      <Panel panel={wave} art={<WaveArt label={wave.art} />} />
    </ol>
  );
}
