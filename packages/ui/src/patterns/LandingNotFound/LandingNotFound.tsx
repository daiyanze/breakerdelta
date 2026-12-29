/** @jsxImportSource dicranum */
/**
 * The landing page's 404 page (owner, 2026-12-28): a large "404" whose zero
 * is Delta the cat curled up asleep, with Breaker the gull calling from the
 * top of the last four; under it the sentence that is the page's heading, a
 * line on why there is nothing here, and two ways out, each a button: the
 * landing page's front page and the first beat's. The page passes finished
 * text and ready hrefs; no island. Styles: `LandingNotFound.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";
import { Button } from "../../primitives/Button/Button.tsx";
import { Mascot } from "../Mascot/Mascot.tsx";

export interface LandingNotFoundProps {
  /** "The tide took this page." The page's `h1`. */
  title: string;
  /** Why there is nothing at this address. */
  text: string;
  /** The first way out, the page's main action: the landing page's front page. */
  home: { href: string; text: string };
  /** The second: a beat's front page. */
  beat: { href: string; text: string };
  /** The picture's accessible name: the number and what the two mascots do in it. */
  art: string;
}

export function LandingNotFound(props: LandingNotFoundProps): JSX.Element {
  return (
    <section class="LandingNotFound">
      <p class="LandingNotFound-number" role="img" aria-label={props.art}>
        <span class="LandingNotFound-digit">4</span>
        <span class="LandingNotFound-zero">
          <Mascot mascot="delta" pose="curled-up" />
        </span>
        <span class="LandingNotFound-digit">
          4
          <span class="LandingNotFound-gull">
            <Mascot mascot="breaker" pose="calling" />
          </span>
        </span>
      </p>
      <h1 class="LandingNotFound-title">{props.title}</h1>
      <p class="LandingNotFound-text">{props.text}</p>
      <div class="LandingNotFound-ways">
        <Button href={props.home.href} variant="solid">
          {props.home.text}
        </Button>
        <Button href={props.beat.href}>{props.beat.text}</Button>
      </div>
    </section>
  );
}
