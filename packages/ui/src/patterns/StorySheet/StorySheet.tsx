/** @jsxImportSource preact */
/**
 * A story's page as a newspaper sets it (owner, 2026-12-27;
 * `design/newspaper/README.md`): the section's name, the headline and one
 * line under it, centred over a double rule; then the story in the wide
 * column and, beside a thin line, a rail with the wave's facts and
 * whatever the page puts under them. One column under the two-column
 * breakpoint. Server-rendered; every string is finished text. Styles:
 * `StorySheet.css`.
 */
import type { ComponentChildren, VNode } from "preact";

export interface StorySheetProps {
  /** The id of the headline, which names the article. */
  id: string;
  /** The story's section, a link to its page; left out for a wave with no category. */
  kicker?: { text: string; href: string };
  /** The headline, in its own language. */
  title: { text: string; lang: string };
  /** "6 independent sources, 31 echoes". */
  byline: string;
  /** The rail's name, "The wave in figures". */
  factsName: string;
  /** What is known of the wave: "High water" and "196, Nov 19 at 14:00". */
  facts: readonly { label: string; value: string }[];
  /** Under the facts, in the rail. */
  rail?: ComponentChildren;
  /** The story: the wide column. */
  children: ComponentChildren;
}

export function StorySheet(props: StorySheetProps): VNode {
  const { kicker } = props;
  return (
    <article class="StorySheet" aria-labelledby={props.id}>
      <header class="StorySheet-head">
        {kicker === undefined ? null : (
          <p class="StorySheet-kicker">
            <a class="StorySheet-section" href={kicker.href}>
              {kicker.text}
            </a>
          </p>
        )}
        <h1 id={props.id} class="StorySheet-title" lang={props.title.lang}>
          {props.title.text}
        </h1>
        <p class="StorySheet-byline">{props.byline}</p>
      </header>
      <div class="StorySheet-body">
        <div class="StorySheet-main">{props.children}</div>
        <aside class="StorySheet-rail" aria-label={props.factsName}>
          <h2 class="StorySheet-name">{props.factsName}</h2>
          <dl class="StorySheet-facts">
            {props.facts.map((fact) => (
              <div class="StorySheet-fact" key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
          {props.rail}
        </aside>
      </div>
    </article>
  );
}
