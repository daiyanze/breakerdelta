/** @jsxImportSource preact */
/**
 * The top of the topic page (#125; owner, 2026-12-22, the redesign;
 * `design/system/components/TopicHeader`): the headline, the summary under
 * it, and beside them the wave's news image with Copy link. A wave with no
 * image has no picture and its words take the room. Under the summary: its
 * corrections, and one line that says a model wrote it, with the earlier
 * versions behind it. A withdrawn summary, or none yet, leaves a note in its
 * place. Server-rendered; `CopyLink` in it is an island, the earlier versions
 * are a `<details>`. Every string is finished text. Styles: `TopicHeader.css`.
 */
import type { VNode } from "preact";
import { Button } from "../../primitives/Button/Button.tsx";
import CopyLink, { type CopyLinkProps } from "../../primitives/CopyLink/CopyLink.island.tsx";

/** A text with its own language. */
export interface TopicText {
  text: string;
  lang: string;
}

/**
 * A part of a line under the headline: finished text in the page's
 * language, or a text in its own language (another topic's name).
 */
export type TopicNoteRun = string | TopicText;

export interface TopicSummary {
  kind: "published";
  /** What to know before reading: a name ("Unverified") and why. Unverified first. */
  cautions: readonly { kind: "unverified" | "unread"; name: string; why: string }[];
  /** The model's text. */
  body: TopicText;
  /** Newest first: "Correction, Nov 18 at 09:30" and what was corrected. */
  corrections: readonly { id: string; title: string; text: TopicText }[];
  /** That a model wrote it, which version this is and when; it links to who does what. */
  by: { text: string; href: string };
  /** Why each version was written, newest first; left out when there is one version only. */
  earlier?: {
    name: string;
    versions: readonly { version: number; text: string; reason: TopicText; corrected?: string }[];
    /** Starts unfolded, for the catalog; pages leave it out. */
    open?: boolean;
  };
}

/** What stands in the place of a summary that is not there. */
export interface TopicNotice {
  kind: "withdrawn" | "none";
  lead: string;
  text: TopicText;
}

/** The publisher's image (ADR 0031): hotlinked, shown whole, credited under it. */
export interface TopicImage {
  src: string;
  width: number | null;
  height: number | null;
  credit: { text: string; href: string };
}

export interface TopicHeaderProps {
  /** The id of the headline, which names the section. */
  id: string;
  /**
   * The headline, in its own language. Left out inside a `StorySheet`,
   * which sets the headline with this `id` over the columns: then the
   * picture comes first and the summary under it, in one column.
   */
  title?: TopicText;
  /** Lines under the headline: that the wave went flat, that another topic was merged into it. */
  notes?: readonly (readonly TopicNoteRun[])[];
  summary: TopicSummary | TopicNotice;
  image?: TopicImage;
  copy: CopyLinkProps;
  /** The topic as JSON. */
  json: { href: string; label: string };
  /** Saves the topic's tall share card (#129), on phones only; left out when there is no card. */
  save?: { href: string; file: string; label: string };
}

/** Between two sentences: a full-width stop brings its own space. */
const gap = (sentence: string) => (/[。）]$/.test(sentence) ? "" : " ");

const note = (runs: readonly TopicNoteRun[], key: number) => (
  <p key={key} class="TopicHeader-note">
    {runs.map((run, k) =>
      typeof run === "string" ? (
        run
      ) : (
        <span key={k} lang={run.lang}>
          {run.text}
        </span>
      ),
    )}
  </p>
);

const published = (s: TopicSummary) => (
  <>
    {s.cautions.map((c) => (
      <p key={c.kind} class="TopicHeader-caution" data-kind={c.kind}>
        <strong>{c.name}</strong> {c.why}
      </p>
    ))}
    <p class="TopicHeader-body" lang={s.body.lang}>
      {s.body.text}
    </p>
    {s.corrections.map((c) => (
      <p key={c.id} class="TopicHeader-correction">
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
              <li key={v.version}>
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

/** Whole in its frame, loaded from the publisher with no referrer, nothing over it (ADR 0031). */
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

export function TopicHeader(props: TopicHeaderProps): VNode {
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
            <Button variant="secondary" href={save.href} download={save.file}>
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
