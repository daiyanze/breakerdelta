/** @jsxImportSource dicranum */
import { Button, signal } from "dicranum";
import { island } from "../../runtime/island.ts";

export type CopyState = "idle" | "copied" | "failed";

export interface CopyLinkProps {
  path?: string;
  text?: string;
  label: string;
  copied: string;
  failed: string;
  state?: CopyState;
}

export async function copyText(
  text: string,
  clipboard: () => Pick<Clipboard, "writeText"> | undefined,
): Promise<"copied" | "failed"> {
  try {
    const board = clipboard();
    if (board === undefined) return "failed";
    await board.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}

function CopyLink(props: CopyLinkProps) {
  const state = signal<CopyState>(props.state ?? "idle");
  const texts = { idle: props.label, copied: props.copied, failed: props.failed };
  const copy = async () => {
    const value = props.text ?? new URL(props.path ?? "", location.href).href;
    state.value = await copyText(value, () => navigator.clipboard);
  };
  return (
    <span class="CopyLink">
      <Button size="small" onClick={copy}>
        <span class="CopyLink-texts">
          {(["idle", "copied", "failed"] as const).map((s) => (
            <span
              class={() => (s === state.value ? "CopyLink-text" : "CopyLink-text CopyLink-other")}
            >
              {texts[s]}
            </span>
          ))}
        </span>
      </Button>
      <span class="CopyLink-status" role="status">
        {() => (state.value === "idle" ? "" : texts[state.value])}
      </span>
    </span>
  );
}

export default island("CopyLink", CopyLink);
