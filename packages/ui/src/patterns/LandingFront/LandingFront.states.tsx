/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { SubscribeForm } from "../SubscribeForm/SubscribeForm.tsx";
import { LandingFront, type LandingFrontProps } from "./LandingFront.tsx";

// Text from the landing strings (`apps/landing/src/core/strings/`); the
// waves, their figures and the addresses are invented samples. The text's
// length sets the layout, so long text and each language are states (ADR
// 0020, section 12).
const BEAT = "https://ai-tech.example.org";
const TREND = [0, 12, 40, 96, 131, 150, 158, 160, 161, 163, 166, 170, 172, 175, 180, 184, 188, 190];

const form = (label: string, placeholder: string, button: string) => (
  <SubscribeForm
    id="states-subscribe"
    action="/signup"
    label={label}
    placeholder={placeholder}
    button={button}
    sending="Sending"
    invalid="That does not look like an email address."
  />
);

const en: LandingFrontProps = {
  banner: ["Catch waves", "before they break"],
  deck: "One outlet reporting is an echo. Two independent outlets on the same story make a wave. Every hour this paper reads where news starts and puts the rising waves on its front page.",
  article: {
    title: "How this paper measures a wave",
    paragraphs: [
      "When a story first appears, one outlet has it. It may be big, or forgotten by tomorrow. We write it down and call it an echo.",
      "When a second, unrelated outlet reports it too, it becomes a wave. Each outlet after that makes the wave taller; when nobody follows, it slowly goes flat.",
      "Code alone computes the height. The model only groups reports about the same thing and writes a short summary.",
    ],
    actions: [
      { href: `${BEAT}/`, label: "Open the AI and tech beat" },
      { href: `${BEAT}/about#height`, label: "How height is computed" },
    ],
  },
  wave: {
    label: "The tallest wave right now, and its height over the last day",
    kicker: "The tallest wave right now",
    headline: { text: "A sample harbour reopens after the storm", href: `${BEAT}/topic/a` },
    stamp: "Wave",
    facts: ["6 independent sources, 31 echoes", "Height 190"],
    trend: TREND,
    points: 24,
    caption: "Wave height over the last 24 hours, measured every hour.",
  },
  news: {
    title: "Today's news",
    lead: {
      headline: { text: "A sample harbour reopens after the storm", href: `${BEAT}/topic/a` },
      summary:
        "An invented summary of an invented story: the harbour board said on Tuesday that ships may come in again, two days after the storm closed the gates.",
      meta: "6 independent sources, 31 echoes",
    },
    more: [
      {
        headline: { text: "A sample ferry line adds a night crossing", href: `${BEAT}/topic/b` },
        meta: "4 independent sources, 14 echoes",
      },
      {
        headline: { text: "Un phare d'exemple rallumé", lang: "fr", href: `${BEAT}/topic/c` },
        meta: "5 independent sources, 12 echoes",
      },
      {
        headline: { text: "A sample fish market moves indoors", href: `${BEAT}/topic/d` },
        meta: "4 independent sources, 9 echoes",
      },
    ],
    front: { href: `${BEAT}/`, label: "Read the whole front page" },
  },
  coupon: {
    title: "Coupon",
    form: form(
      "Fill in your address and the gull brings new waves to your inbox.",
      "you@example.com",
      "Subscribe",
    ),
    fine: "No need to cut it out. Every mail has an unsubscribe link.",
  },
  sea: {
    title: "Sea report",
    figures: [
      { value: "16", label: "waves up" },
      { value: "5", label: "new today" },
      { value: "190", label: "tallest wave" },
    ],
    note: "Choppy. A crowded front page today.",
  },
  notices: {
    title: "Classifieds",
    items: [
      {
        title: "The front page is public JSON",
        text: "No key. Take it and use it.",
        code: `curl ${BEAT}/api/v1/board`,
        codeLabel: "Command to run",
      },
      {
        title: "A line for agents",
        text: "Add the address to an MCP client and it can look up today's waves.",
        code: `${BEAT}/mcp`,
        codeLabel: "Address",
      },
      {
        title: "Run a paper of your own",
        text: "Open source, Apache-2.0. One machine of your own is enough.",
        code: "bun install && bun run local",
        codeLabel: "Command to run",
      },
    ],
    copy: { label: "Copy", copied: "Copied", failed: "Not copied" },
  },
  index: {
    title: "Index",
    rows: [
      {
        link: { href: `${BEAT}/`, label: "AI and tech" },
        note: "Models, chips, agents, and the companies behind them.",
        live: "Live",
      },
      {
        link: { href: "https://example.com/repository", label: "Your own beat" },
        note: "Read how on GitHub",
      },
      {
        link: { href: `${BEAT}/reports`, label: "Daily, weekly and monthly reports" },
        note: "Every back issue",
      },
      {
        link: { href: "https://docs.example.org/", label: "Docs" },
        note: "Deploying, the API, how it works",
      },
    ],
  },
};

// The board did not answer: no picture, no news, no sea report; no beat sends mail.
const { wave: _wave, news: _news, sea: _sea, ...bare } = en;

export default states(LandingFront, {
  default: en,
  noBoard: {
    ...bare,
    coupon: {
      title: "Coupon",
      text: "Mail is not open yet. The Atom feed is.",
      feed: { href: `${BEAT}/feed.xml`, label: "Atom feed" },
      fine: "No need to cut it out. Every mail has an unsubscribe link.",
    },
  },
  long: {
    ...en,
    banner: ["Catch every single wave", "a long time before it finally breaks on the shore"],
    wave: {
      ...(en.wave as NonNullable<LandingFrontProps["wave"]>),
      headline: {
        text: "A sample harbour with an internationalisation-length name reopens after the longest storm anyone in the invented town can remember",
        href: `${BEAT}/topic/a`,
      },
      // A wave three runs old: the chart is narrower.
      trend: [40, 96, 131],
    },
    index: {
      title: "Index",
      rows: [
        {
          link: {
            href: `${BEAT}/`,
            label: "A beat with a very long name that does not fit one line on a phone",
          },
          note: "A line about the beat that is long as well, so the row wraps under its name instead of pushing the page wider.",
          live: "Live",
        },
        ...en.index.rows.slice(1),
      ],
    },
  },
});
