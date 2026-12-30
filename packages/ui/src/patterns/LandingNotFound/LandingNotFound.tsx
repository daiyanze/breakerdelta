/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";

export interface LandingNotFoundProps {
  title: string;
  text: string;
  home: { href: string; text: string };
  beat: { href: string; text: string };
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
        <Button href={props.home.href} kind="main">
          {props.home.text}
        </Button>
        <Button href={props.beat.href}>{props.beat.text}</Button>
      </div>
    </section>
  );
}
