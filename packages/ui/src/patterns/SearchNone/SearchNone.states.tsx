/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { SearchNone, type SearchNoneProps } from "./SearchNone.tsx";

// Board 28.
const EN: SearchNoneProps = {
  title: "Nothing on the horizon for “quantum toaster”.",
  text: "No wave, echo or source from the last 14 days mentions it. Echo headlines are searched exactly as published, so one word or a company name usually works better than a phrase.",
  primary: { href: "/", text: "See the 16 waves up now" },
  secondary: { href: "/echoes", text: "Browse today’s 214 echoes" },
};

export default states(SearchNone, {
  default: EN,
  long: {
    ...EN,
    title:
      "Nothing on the horizon for “Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft”.",
    primary: { href: "/", text: "See the 1204 waves up now" },
    secondary: { href: "/echoes", text: "Browse today’s 31415 echoes" },
  },
});
