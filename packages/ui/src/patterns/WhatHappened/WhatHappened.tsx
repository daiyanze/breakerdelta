/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Notice } from "../../primitives/Notice/Notice.tsx";
import { Band } from "../Band/Band.tsx";
import { NewsImage, type NewsImageProps } from "../NewsImage/NewsImage.tsx";

export interface SummaryText {
  text: string;
  lang: string;
}

export interface SummaryLink extends SummaryText {
  href: string;
}

export interface SummaryLabel {
  kind: "unverified" | "unread";
  text: string;
}

export interface PublishedSummary {
  kind: "published";
  labels: readonly SummaryLabel[];
  caution?: string;
  corrections: readonly { id: string; title: string; text: SummaryText; kept: string }[];
  body: SummaryText;
  version: string;
  reason: SummaryText;
  basis?: string;
  model: { text: string; link: { href: string; text: string } };
  earlier?: {
    name: string;
    versions: readonly { version: number; text: string; reason: SummaryText; corrected?: string }[];
    open?: boolean;
  };
}

export interface SummaryNotice {
  kind: "withdrawn" | "none";
  lead: string;
  text: SummaryText;
}

export interface WhatHappenedProps {
  id: string;
  name: string;
  note?: string;
  also?: readonly (string | SummaryLink)[];
  summary: PublishedSummary | SummaryNotice;
  image?: NewsImageProps;
}

const gap = (sentence: string) => (/[。）]$/.test(sentence) ? "" : " ");

function Published(s: PublishedSummary): JSX.Element {
  const unverified = s.labels.some((l) => l.kind === "unverified");
  return (
    <div class="WhatHappened">
      {s.labels.length === 0 ? null : (
        <ul class="WhatHappened-labels">
          {s.labels.map((l) => (
            <li class="WhatHappened-label" data-kind={l.kind}>
              {l.text}
            </li>
          ))}
        </ul>
      )}
      {s.caution === undefined ? null : <p class="WhatHappened-aside">{s.caution}</p>}
      {s.corrections.map((c) => (
        <Notice title={c.title} text={c.text} kept={c.kept} />
      ))}
      <p
        class={unverified ? "WhatHappened-body" : "WhatHappened-body WhatHappened-drop"}
        lang={s.body.lang}
      >
        {s.body.text}
      </p>
      <p class="WhatHappened-small">
        {s.version}
        {gap(s.version)}
        <span lang={s.reason.lang}>{s.reason.text}</span>
      </p>
      <p class="WhatHappened-small WhatHappened-model">
        {s.basis === undefined ? null : s.basis + gap(s.basis)}
        {s.model.text}
        {gap(s.model.text)}
        <a class="WhatHappened-link" href={s.model.link.href}>
          {s.model.link.text}
        </a>
      </p>
      {s.earlier === undefined ? null : (
        <details class="WhatHappened-earlier" open={s.earlier.open === true}>
          <summary class="WhatHappened-toggle">{s.earlier.name}</summary>
          <ol class="WhatHappened-versions">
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
  );
}

export function WhatHappened(props: WhatHappenedProps): JSX.Element {
  const { summary, also, image } = props;
  const links =
    also === undefined ? null : (
      <p class="WhatHappened-also">
        {also.map((piece) =>
          typeof piece === "string" ? (
            piece
          ) : (
            <a class="WhatHappened-link" href={piece.href} hreflang={piece.lang} lang={piece.lang}>
              {piece.text}
            </a>
          ),
        )}
      </p>
    );
  return (
    <Band
      id={props.id}
      name={props.name}
      {...(props.note === undefined ? {} : { note: props.note })}
      rail={
        image === undefined ? (
          links
        ) : (
          <div class="WhatHappened-rail">
            <NewsImage {...image} />
            {links}
          </div>
        )
      }
    >
      {summary.kind === "published" ? (
        <Published {...summary} />
      ) : (
        <div class="WhatHappened">
          <p class="WhatHappened-aside" data-kind={summary.kind}>
            <strong>{summary.lead}</strong>
            {gap(summary.lead)}
            <span lang={summary.text.lang}>{summary.text.text}</span>
          </p>
        </div>
      )}
    </Band>
  );
}
