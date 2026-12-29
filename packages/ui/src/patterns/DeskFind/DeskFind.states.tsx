/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import dataDeskStates from "../DataDesk/DataDesk.states.tsx";
import DeskFind, { type DeskFindProps } from "./DeskFind.island.tsx";

const base: DeskFindProps = {
  id: "find-groups",
  label: "Find a source group",
  placeholder: "Part of its name",
  rows: ["group-a", "group-b", "group-c"],
  count: "{count} of {of}",
  words: dataDeskStates.states.default?.words as DeskFindProps["words"],
  shown: true,
};

export default states(DeskFind, {
  default: base,
  zh: { ...base, id: "find-groups-zh", label: "找来源组", placeholder: "名称里的字" },
});
