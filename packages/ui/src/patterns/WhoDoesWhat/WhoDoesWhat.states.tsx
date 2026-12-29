/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { WhoDoesWhat } from "./WhoDoesWhat.tsx";

// Board 09's lists and the site's Chinese and Japanese for them. The lists'
// length sets the box's height, so long text and each language are states
// (ADR 0020, section 12); so is a side without its line.
export default states(WhoDoesWhat, {
  default: {
    id: "who",
    anchor: "who",
    name: "Who does what?",
    note: "The model only writes. Whether something is a wave is never its call.",
    model: {
      title: "A model wrote",
      items: ["The topic name", "The summary and its translations"],
    },
    code: {
      title: "Code decided",
      items: ["That this is a wave", "Its height and its rank"],
      note: "Every echo on a topic page is a link we actually fetched.",
    },
  },
});
