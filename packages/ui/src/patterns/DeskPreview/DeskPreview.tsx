/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";
import { DeskPart } from "../DeskPart/DeskPart.tsx";

export interface DeskPreviewProps {
  title: string;
  note: string;
  children: Child;
  action: string;
  fields: readonly { name: string; value: string }[];
  button: string;
  back: { href: string; label: string };
}

export function DeskPreview(props: DeskPreviewProps): JSX.Element {
  return (
    <DeskPart id="desk-preview" title={props.title} note={props.note}>
      <div class="DeskPart-look">{props.children}</div>
      <form class="form-foot" method="post" action={props.action}>
        {props.fields.map((f) => (
          <input type="hidden" name={f.name} value={f.value} />
        ))}
        <Button type="submit" kind="main">
          {props.button}
        </Button>
        <Button href={props.back.href}>{props.back.label}</Button>
      </form>
    </DeskPart>
  );
}
