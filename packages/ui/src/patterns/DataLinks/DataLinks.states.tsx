/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { DataLinks } from "./DataLinks.tsx";

// Board 09's items and the site's Chinese and Japanese for them. The number
// of items sets the grid's rows, so a site without email is a state; so
// are long text and each language (ADR 0020, section 12). The hrefs are
// samples.
const REPOSITORY = "https://github.com/daiyanze/breakerdelta";

export default states(DataLinks, {
  default: {
    id: "open",
    anchor: "open",
    name: "Take the data",
    note: "Everything on this site is also available without the site.",
    items: [
      { title: "Atom feed", text: "New waves as they form.", href: REPOSITORY },
      { title: "JSON API", text: "The front page and every topic.", href: REPOSITORY },
      { title: "Open data", text: "The full history in a public repository.", href: REPOSITORY },
      { title: "Daily email", text: "One message with the new waves." },
    ],
  },
});
