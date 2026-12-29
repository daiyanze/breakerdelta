/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { AboutComic } from "./AboutComic.tsx";

export default states(AboutComic, {
  default: {
    echo: {
      title: "1. An echo",
      text: "One source mentions something: a repository taking off, a forum post, a lab’s blog. We record it and wait.",
      art: "One source: a single ripple on the sea",
    },
    wave: {
      title: "2. A wave",
      text: "Other independent sources pick it up. Echoes on the same story stack, and only then do we write a summary.",
      art: "Two independent sources: their ripples meet and the echoes stack into a wave",
    },
  },
});
