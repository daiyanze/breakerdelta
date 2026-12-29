/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import CopyLink from "../../primitives/CopyLink/CopyLink.island.tsx";
import { Band } from "../Band/Band.tsx";
import { PageHero } from "../PageHero/PageHero.tsx";

export type TextPart =
  | string
  | { text: string; href: string }
  | { text: string; strong: true }
  | { text: string; code: true };

export type TextLine = string | readonly TextPart[];

export interface TextTable {
  head: readonly TextLine[];
  rows: readonly (readonly TextLine[])[];
}

export type CodeKind = "keyword" | "string" | "literal" | "name" | "comment";

export type CodePart = string | { text: string; kind: CodeKind };

export type TextBlock =
  | TextLine
  | { list: readonly TextLine[]; ordered?: boolean }
  | { code: string; parts?: readonly CodePart[]; lang?: string }
  | { table: TextTable }
  | { note: readonly TextLine[]; tone?: "warning" };

export interface CopyWords {
  label: string;
  copied: string;
  failed: string;
}

export interface TextSection {
  id: string;
  heading: string;
  body: readonly TextBlock[];
}

export interface TextPageProps {
  title: string;
  summary: string;
  updated: { label: string; date: string; text: string };
  sections: readonly TextSection[];
}

function part(p: TextPart): JSX.Element | string {
  if (typeof p === "string") return p;
  if ("href" in p) return <a href={p.href}>{p.text}</a>;
  if ("code" in p) return <code class="TextPage-code">{p.text}</code>;
  return <strong>{p.text}</strong>;
}

function line(l: TextLine): JSX.Element | string | (JSX.Element | string)[] {
  return typeof l === "string" ? l : l.map(part);
}

const isList = (b: TextBlock): b is { list: readonly TextLine[]; ordered?: boolean } =>
  typeof b === "object" && !Array.isArray(b) && "list" in b;

const isCode = (b: TextBlock): b is { code: string; parts?: readonly CodePart[]; lang?: string } =>
  typeof b === "object" && !Array.isArray(b) && "code" in b;

const isTable = (b: TextBlock): b is { table: TextTable } =>
  typeof b === "object" && !Array.isArray(b) && "table" in b;

const isNote = (b: TextBlock): b is { note: readonly TextLine[]; tone?: "warning" } =>
  typeof b === "object" && !Array.isArray(b) && "note" in b;

export function textBlock(b: TextBlock, copy?: CopyWords): JSX.Element {
  if (isNote(b))
    return (
      <aside class="TextPage-note" {...(b.tone === undefined ? {} : { "data-tone": b.tone })}>
        {b.note.map((l) => (
          <p class="TextPage-text">{line(l)}</p>
        ))}
      </aside>
    );
  if (isList(b)) {
    const items = b.list.map((item) => <li>{line(item)}</li>);
    return b.ordered === true ? (
      <ol class="TextPage-list">{items}</ol>
    ) : (
      <ul class="TextPage-list">{items}</ul>
    );
  }
  if (isTable(b))
    return (
      <div class="TextPage-tableFrame" tabindex={0}>
        <table class="TextPage-table">
          <thead>
            <tr>
              {b.table.head.map((h) => (
                <th scope="col">{line(h)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.table.rows.map((r) => (
              <tr>
                {r.map((c, k) => (k === 0 ? <th scope="row">{line(c)}</th> : <td>{line(c)}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (isCode(b)) {
    const pre = (
      <pre class="TextPage-pre" tabindex={0}>
        <code class={b.lang === undefined ? undefined : `language-${b.lang}`}>
          {b.parts === undefined
            ? b.code
            : b.parts.map((p) =>
                typeof p === "string" ? p : <span class={`TextPage-${p.kind}`}>{p.text}</span>,
              )}
        </code>
      </pre>
    );
    return copy === undefined ? (
      pre
    ) : (
      <div class="TextPage-codeBlock">
        <div class="TextPage-codeBar">
          <CopyLink text={b.code} {...copy} />
        </div>
        {pre}
      </div>
    );
  }
  return <p class="TextPage-text">{line(b)}</p>;
}

export function TextPage(props: TextPageProps): JSX.Element {
  const { updated } = props;
  return (
    <div class="TextPage">
      <PageHero title={props.title} text={props.summary} />
      <p class="TextPage-updated">
        {updated.label} <time datetime={updated.date}>{updated.text}</time>
      </p>
      <div class="TextPage-sections">
        {props.sections.map((s) => (
          <Band id={s.id} name={s.heading}>
            <div class="TextPage-body">{s.body.map((b) => textBlock(b))}</div>
          </Band>
        ))}
      </div>
    </div>
  );
}
