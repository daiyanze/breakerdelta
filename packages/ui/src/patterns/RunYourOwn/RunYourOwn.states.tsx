/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { RunYourOwn } from "./RunYourOwn.tsx";

// Board 09's text, with the command the repository's README gives in place
// of the board's "[INSTALL COMMAND]", and the site's Chinese and Japanese.
// The text's length sets where the links fall, so long text and each
// language are states (ADR 0020, section 12); so is a way without a
// command. The hrefs are samples.
const REPOSITORY = "https://github.com/daiyanze/breakerdelta";

export default states(RunYourOwn, {
  default: {
    id: "own",
    anchor: "own",
    name: "Run your own",
    note: "Same code, two ways to run it. Pick your own sources, keywords, schedule and model.",
    link: { href: REPOSITORY, text: "Open the repository" },
    ways: [
      {
        title: "On your machine",
        text: "No cloud account. One command starts it and you open it in your browser. Use a hosted model or one running locally.",
        command: "bun install && bun run local",
        link: { href: `${REPOSITORY}#two-ways-to-run`, text: "Read the local setup guide" },
      },
      {
        title: "On Cloudflare",
        text: "A public site with an admin area, a daily email and an open data export. This is how the official instance runs.",
        link: { href: `${REPOSITORY}#two-ways-to-run`, text: "Read the deploy guide" },
      },
    ],
  },
});
