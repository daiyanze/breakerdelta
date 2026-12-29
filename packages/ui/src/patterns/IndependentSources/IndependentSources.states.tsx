/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { IndependentSources } from "./IndependentSources.tsx";

// Board 09's text, with the wave threshold at the settings' default
// (three), and the site's Chinese and Japanese for it. The text's length
// sets the layout, so long text and each language are states (ADR 0020,
// section 12). The hrefs are samples.
export default states(IndependentSources, {
  default: {
    id: "independent",
    name: "What counts as independent?",
    text: "Ten outlets repeating one wire story are one voice, not ten. Sources are fetched in groups, and a whole group counts once however many of its outlets carry the story.",
    roles: [
      {
        name: "Origin.",
        text: "Where stories tend to start: forums, code hosts, lab blogs, key accounts.",
        kind: "origin",
      },
      {
        name: "Pickup.",
        text: "Where they spread: press groups, news search, newsletters.",
        kind: "pickup",
      },
    ],
    rule: "A wave needs 3 independent sources. Every source named on a topic page links to an item we actually fetched.",
    link: { href: "/sources", text: "See every source we read" },
  },
});
