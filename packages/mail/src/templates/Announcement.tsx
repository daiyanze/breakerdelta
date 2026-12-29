/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Shell } from "../Shell.tsx";
import { type NoticeData, Written } from "./Notice.tsx";

export function Announcement({ data }: { data: NoticeData }): ReactElement {
  return (
    <Shell frame={{ ...data, tagTone: "blue" }}>
      <Written data={data} />
    </Shell>
  );
}
