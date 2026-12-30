/** @jsxImportSource dicranum */
import { Card } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";

export interface DeskPartProps {
  id: string;
  title?: Child;
  level?: 2 | 3;
  note?: Child;
  children?: Child;
}

export function DeskPart(props: DeskPartProps): JSX.Element {
  return (
    <div class="DeskPart">
      <Card
        id={props.id}
        level={props.level ?? 2}
        {...(props.title === undefined ? {} : { title: props.title })}
      >
        {props.note === undefined ? null : <p class="form-hint">{props.note}</p>}
        {props.children}
      </Card>
    </div>
  );
}
