/** @jsxImportSource dicranum */
import { Alert } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";

export interface DeskNotice {
  text: string;
  alert: boolean;
}

export function NoticeLine(props: { notice: DeskNotice | undefined }): JSX.Element | null {
  if (props.notice === undefined) return null;
  return <Alert tone={props.notice.alert ? "bad" : "good"}>{props.notice.text}</Alert>;
}

export const hidden = (fields: Readonly<Record<string, string>>) =>
  Object.entries(fields).map(([name, value]) => <input type="hidden" name={name} value={value} />);

export const lines = (all: readonly Child[]): Child =>
  all.map((line, k) => (
    <>
      {k === 0 ? null : <br />}
      {line}
    </>
  ));
