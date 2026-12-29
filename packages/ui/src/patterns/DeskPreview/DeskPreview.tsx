/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";

export interface DeskPreviewProps {
  title: string;
  note?: string;
  children: Child;
  action: string;
  fields: readonly { name: string; value: string }[];
  button: string;
  back: { href: string; label: string };
}

export function DeskPreview(props: DeskPreviewProps): JSX.Element {
  return (
    <section class="DeskPreview" aria-labelledby="DeskPreview-title">
      <h2 class="DeskPreview-title" id="DeskPreview-title">
        {props.title}
      </h2>
      {props.note === undefined ? null : <p class="DeskPreview-note">{props.note}</p>}
      <div class="DeskPreview-look">{props.children}</div>
      <form class="DeskPreview-form" method="post" action={props.action}>
        {props.fields.map((f) => (
          <input type="hidden" name={f.name} value={f.value} />
        ))}
        <Button type="submit" kind="main">
          {props.button}
        </Button>
        <a class="DeskPreview-back" href={props.back.href}>
          {props.back.label}
        </a>
      </form>
    </section>
  );
}
