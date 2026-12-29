/** @jsxImportSource react */
import type { CSSProperties, ReactElement, ReactNode } from "react";
import {
  BLUE,
  font,
  GAP,
  INK,
  INK_2,
  ON_SUN,
  PAPER,
  RED,
  RULE,
  SPACE,
  SUN,
  THIN,
  WIDTH,
} from "./style.ts";

export interface Link {
  label: string;
  href: string;
}

export interface Frame {
  lang: string;
  subject: string;
  preview: string;
  siteName: string;
  dateline?: string;
  tag?: string;
  tagTone?: "sun" | "red" | "blue";
  top?: { text: string; link: Link };
  footer: string;
  links: Link[];
}

export function Block({
  children,
  last = false,
  ruled = false,
}: {
  children: ReactNode;
  last?: boolean;
  ruled?: boolean;
}): ReactElement {
  const style: CSSProperties = {
    padding: `${SPACE.lg} ${SPACE.xl} ${last ? SPACE.xl : 0}`,
  };
  return (
    <tr>
      <td style={style}>
        {ruled ? (
          <div style={{ borderTop: `${THIN} solid ${INK}`, paddingTop: SPACE.md }}>{children}</div>
        ) : (
          children
        )}
      </td>
    </tr>
  );
}

export function Button({ link }: { link: Link }): ReactElement {
  return (
    <a
      href={link.href}
      style={{
        display: "inline-block",
        background: INK,
        color: PAPER,
        ...font("button"),
        padding: `${SPACE.sm} ${SPACE.md}`,
        textDecoration: "none",
      }}
    >
      {link.label}
    </a>
  );
}

export function TextLink({ link }: { link: Link }): ReactElement {
  return (
    <a href={link.href} style={{ color: INK, ...font("label") }}>
      {link.label}
    </a>
  );
}

const TONES = {
  sun: { background: SUN, color: ON_SUN },
  red: { background: RED, color: PAPER },
  blue: { background: BLUE, color: PAPER },
} as const;

export function Shell({ frame, children }: { frame: Frame; children: ReactNode }): ReactElement {
  const small = font("small");
  const tone = TONES[frame.tagTone ?? "sun"];
  return (
    <html lang={frame.lang}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width" />
        <meta name="color-scheme" content="light" />
        <title>{frame.subject}</title>
      </head>
      <body style={{ margin: 0, padding: 0, background: PAPER }}>
        <div data-skip-in-text="true" style={{ display: "none", overflow: "hidden", maxHeight: 0 }}>
          {frame.preview}
        </div>
        <table
          role="presentation"
          width={WIDTH}
          cellPadding={0}
          cellSpacing={0}
          align="center"
          style={{ width: WIDTH, maxWidth: "100%", background: PAPER, color: INK, ...font("body") }}
        >
          <tbody>
            {frame.top ? (
              <tr>
                <td
                  style={{
                    padding: `${SPACE.sm} ${SPACE.xl}`,
                    borderBottom: `${THIN} solid ${INK}`,
                    ...small,
                    color: INK,
                  }}
                >
                  {frame.top.text}{" "}
                  <a href={frame.top.link.href} style={{ color: INK }}>
                    {frame.top.link.label}
                  </a>
                </td>
              </tr>
            ) : null}
            <tr>
              <td
                align="center"
                style={{ padding: `${SPACE.xl} ${SPACE.xl} 0`, textAlign: "center" }}
              >
                <p style={{ margin: 0, ...font("headline-2"), fontWeight: 900, color: INK }}>
                  {frame.siteName}
                </p>
              </td>
            </tr>
            <tr>
              <td style={{ padding: `${SPACE.md} ${SPACE.xl} 0` }}>
                <div style={{ borderTop: `${RULE} solid ${INK}`, lineHeight: 0, fontSize: 0 }}>
                  &nbsp;
                </div>
                <div
                  style={{
                    marginTop: GAP,
                    borderTop: `${THIN} solid ${INK}`,
                    lineHeight: 0,
                    fontSize: 0,
                  }}
                >
                  &nbsp;
                </div>
                {frame.dateline ? (
                  <p
                    style={{
                      margin: 0,
                      padding: `${SPACE.xs} 0`,
                      borderBottom: `${THIN} solid ${INK}`,
                      textAlign: "center",
                      ...small,
                      color: INK_2,
                    }}
                  >
                    {frame.dateline}
                  </p>
                ) : null}
              </td>
            </tr>
            {frame.tag ? (
              <tr>
                <td style={{ padding: `${SPACE.lg} ${SPACE.xl} 0` }}>
                  <span
                    style={{
                      display: "inline-block",
                      ...tone,
                      ...font("label"),
                      padding: `${SPACE.xs} ${SPACE.sm}`,
                    }}
                  >
                    {frame.tag}
                  </span>
                </td>
              </tr>
            ) : null}
            {children}
            <tr>
              <td style={{ padding: `0 ${SPACE.xl} ${SPACE.xl}` }}>
                <div style={{ borderTop: `${RULE} solid ${INK}`, lineHeight: 0, fontSize: 0 }}>
                  &nbsp;
                </div>
                <div
                  style={{
                    marginTop: GAP,
                    borderTop: `${THIN} solid ${INK}`,
                    paddingTop: SPACE.md,
                    textAlign: "center",
                    ...small,
                    color: INK_2,
                  }}
                >
                  <p style={{ margin: `0 0 ${SPACE.sm}` }}>{frame.footer}</p>
                  <p style={{ margin: 0 }}>
                    {frame.links.map((link, i) => (
                      <span key={link.href}>
                        {i > 0 ? " · " : null}
                        <a href={link.href} style={{ color: INK }}>
                          {link.label}
                        </a>
                      </span>
                    ))}
                  </p>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}
