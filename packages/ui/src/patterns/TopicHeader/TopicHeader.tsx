/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import CopyLink, { type CopyLinkProps } from "../../primitives/CopyLink/CopyLink.island.tsx";

export interface TopicText {
  text: string;
  lang: string;
}

export type TopicNoteRun = string | TopicText;

export interface TopicSummary {
  kind: "published";
  cautions: readonly { kind: "unverified" | "unread"; name: string; why: string }[];
  body: TopicText;
  corrections: readonly { id: string; title: string; text: TopicText }[];
  by: { text: string; href: string };
  earlier?: {
    name: string;
    versions: readonly { version: number; text: string; reason: TopicText; corrected?: string }[];
    open?: boolean;
  };
}

export interface TopicNotice {
  kind: "withdrawn" | "none";
  lead: string;
  text: TopicText;
}

export interface TopicImage {
  src: string;
  width: number | null;
  height: number | null;
  credit: { text: string; href: string };
}

export interface TopicHeaderProps {
  id: string;
  title?: TopicText;
  notes?: readonly (readonly TopicNoteRun[])[];
  summary: TopicSummary | TopicNotice;
  image?: TopicImage;
  copy: CopyLinkProps;
  json: { href: string; label: string };
  save?: { href: string; file: string; label: string };
}

const gap = (sentence: string) => (/[。）]$/.test(sentence) ? "" : " ");

const note = (runs: readonly TopicNoteRun[]) => (
  <p class="TopicHeader-note">
    {runs.map((run) => (typeof run === "string" ? run : <span lang={run.lang}>{run.text}</span>))}
  </p>
);

const published = (s: TopicSummary) => (
  <>
    {s.cautions.map((c) => (
      <p class="TopicHeader-caution" data-kind={c.kind}>
        <strong>{c.name}</strong> {c.why}
      </p>
    ))}
    <p class="TopicHeader-body" lang={s.body.lang}>
      {s.body.text}
    </p>
    {s.corrections.map((c) => (
      <p class="TopicHeader-correction">
        <strong>{c.title}</strong> <span lang={c.text.lang}>{c.text.text}</span>
      </p>
    ))}
    <div class="TopicHeader-by">
      <a class="TopicHeader-who" href={s.by.href}>
        {s.by.text}
      </a>
      {s.earlier === undefined ? null : (
        <details class="TopicHeader-earlier" open={s.earlier.open === true}>
          <summary class="TopicHeader-toggle">{s.earlier.name}</summary>
          <ol class="TopicHeader-versions">
            {s.earlier.versions.map((v) => (
              <li>
                {v.text}
                {gap(v.text)}
                <span lang={v.reason.lang}>{v.reason.text}</span>
                {v.corrected === undefined ? null : gap(v.reason.text) + v.corrected}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  </>
);

const picture = (image: TopicImage) => (
  <figure class="TopicHeader-picture">
    <div class="TopicHeader-frame">
      <img
        class="TopicHeader-image"
        src={image.src}
        alt=""
        {...(image.width === null ? {} : { width: image.width })}
        {...(image.height === null ? {} : { height: image.height })}
        loading="eager"
        decoding="async"
        referrerpolicy="no-referrer"
      />
    </div>
    <figcaption>
      <a class="TopicHeader-credit" href={image.credit.href}>
        {image.credit.text}
      </a>
    </figcaption>
  </figure>
);

export function TopicHeader(props: TopicHeaderProps): JSX.Element {
  const { summary, image, save } = props;
  return (
    <section
      class="TopicHeader"
      aria-labelledby={props.id}
      {...(image === undefined ? {} : { "data-picture": true })}
      {...(props.title === undefined ? { "data-sheet": true } : {})}
    >
      {props.title !== undefined || image === undefined ? null : picture(image)}
      <div class="TopicHeader-words">
        {props.title === undefined ? null : (
          <h1 id={props.id} class="TopicHeader-title" lang={props.title.lang}>
            {props.title.text}
          </h1>
        )}
        {(props.notes ?? []).map(note)}
        {summary.kind === "published" ? (
          published(summary)
        ) : (
          <p class="TopicHeader-notice" data-kind={summary.kind}>
            <strong>{summary.lead}</strong>
            {gap(summary.lead)}
            <span lang={summary.text.lang}>{summary.text.text}</span>
          </p>
        )}
      </div>
      {props.title === undefined || image === undefined ? null : picture(image)}
      <div class="TopicHeader-actions">
        <CopyLink {...props.copy} />
        {save === undefined ? null : (
          <span class="TopicHeader-save">
            <Button size="small" href={save.href} download={save.file}>
              {save.label}
            </Button>
          </span>
        )}
        <a class="TopicHeader-json" href={props.json.href}>
          {props.json.label}
        </a>
      </div>
    </section>
  );
}
