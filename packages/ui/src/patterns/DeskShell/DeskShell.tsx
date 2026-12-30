/** @jsxImportSource dicranum */
import { PageHead, Shell, type ShellGroup, type ShellLink } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";
import { MAIN_ID } from "../../runtime/Document.tsx";
import DeskSide from "./DeskSide.island.tsx";

export interface DeskShellProps {
  name: string;
  sub: string;
  menu: string;
  links: readonly (ShellLink | ShellGroup)[];
  path: string;
  tools: Child;
  foot: Child;
  title: string;
  note?: Child;
  children?: Child;
}

export function DeskShell(props: DeskShellProps): JSX.Element {
  return (
    <div class="DeskShell">
      <Shell
        name={
          <>
            <span class="DeskShell-name">{props.name}</span>{" "}
            <span class="DeskShell-sub">{props.sub}</span>
          </>
        }
        links={props.links}
        path={() => props.path}
        bar={props.tools}
        foot={props.foot}
        words={{ nav: props.sub, menu: props.menu }}
      >
        <div class="DeskShell-page stack" id={MAIN_ID} tabindex={-1}>
          <PageHead title={props.title} tabTitle={false}>
            {props.note}
          </PageHead>
          {props.children}
        </div>
      </Shell>
      <DeskSide side="shell-side" />
    </div>
  );
}
