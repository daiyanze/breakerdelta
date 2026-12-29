/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Block, Button, type Frame, Shell } from "./Shell.tsx";
import { font, INK, INK_2, SPACE } from "./style.ts";

export interface ConfirmStrings {
  subject: string;
  preview: string;
  title: string;
  text: string;
  button: string;
  note: string;
  footer: string;
}

export interface ConfirmData extends ConfirmStrings, Pick<Frame, "lang" | "siteName" | "top"> {
  href: string;
  siteHref: string;
  siteLabel: string;
  unsubscribe: string;
  unsubscribeHref: string;
}

export function Confirm({ data }: { data: ConfirmData }): ReactElement {
  return (
    <Shell
      frame={{
        ...data,
        links: [
          { label: data.siteLabel, href: data.siteHref },
          { label: data.unsubscribe, href: data.unsubscribeHref },
        ],
      }}
    >
      <Block last>
        <div style={{ textAlign: "center" }}>
          <h1 style={{ margin: `${SPACE.md} 0`, ...font("headline-3"), color: INK }}>
            {data.title}
          </h1>
          <p style={{ margin: `0 auto ${SPACE.lg}`, maxWidth: "28em", ...font("body") }}>
            {data.text}
          </p>
          <Button link={{ label: data.button, href: data.href }} />
          <p
            style={{
              margin: `${SPACE.lg} auto 0`,
              maxWidth: "28em",
              ...font("small"),
              color: INK_2,
            }}
          >
            {data.note}
          </p>
        </div>
      </Block>
    </Shell>
  );
}
