/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { SubscriptionPrefs, type SubscriptionPrefsProps } from "./SubscriptionPrefs.tsx";

const TOKEN = { token: "sample-token" };

const LANGUAGES = [
  { value: "en", text: "English", lang: "en" },
  { value: "zh", text: "中文", lang: "zh" },
  { value: "ja", text: "日本語", lang: "ja" },
] as const;

const WEEKLY: SubscriptionPrefsProps = {
  id: "weekly",
  title: "Your editions.",
  notice: {
    text: "You now get the weekly edition. The next one arrives on Monday at 08:00.",
    undo: { action: "/subscription/undo", text: "Undo", fields: TOKEN },
  },
  heading: "How often Breaker the gull visits",
  note: "For reader@example.com. Changes apply from the next edition.",
  form: { action: "/subscription", fields: TOKEN },
  editions: {
    legend: "Reports",
    options: [
      {
        value: "daily",
        title: "Daily",
        text: "Every day at 08:00, with the waves that formed since the last one.",
        paper: { name: "Daily", when: "every day" },
      },
      {
        value: "weekly",
        title: "Weekly",
        text: "Every Monday at 08:00: the seven tallest waves.",
        paper: { name: "Weekly", when: "Mondays" },
      },
      {
        value: "monthly",
        title: "Monthly",
        text: "On the 1st at 08:00: the month's report.",
        paper: { name: "Monthly", when: "the 1st" },
      },
    ],
    chosen: ["daily", "weekly"],
    hint: "Tick none to stop every email.",
    stamp: "✓",
  },
  language: { label: "Language of the emails", options: LANGUAGES, chosen: "en" },
  save: "Save my choice",
  footnote:
    "This page opens from a link in your email, so there is no password. Anyone with the link can change these settings, so do not forward it.",
};

export default states(SubscriptionPrefs, {
  default: WEEKLY,
  alerts: {
    ...WEEKLY,
    id: "alerts",
    notice: { ...WEEKLY.notice, text: "Saved. The next email arrives tomorrow at 08:00." },
    alerts: {
      legend: "Wave alerts",
      hint: "Get an email when a new wave forms in a category you tick. Alert emails are capped each day; the reports do not count.",
      categories: [
        { value: "models", title: "Models" },
        { value: "agents", title: "Agents" },
        { value: "developer-tools", title: "Developer tools" },
        { value: "open-source", title: "Open source" },
        { value: "research", title: "Research" },
        { value: "infrastructure-chips", title: "Infrastructure and chips" },
        { value: "security", title: "Security" },
        { value: "policy-business", title: "Policy and business" },
      ],
      chosen: ["models", "security"],
      topicsLegend: "Waves you follow",
      topics: [
        { value: "t1", title: "A lab ships a new open-weight model", href: "/topic/example-one" },
        { value: "t2", title: "Chip export rules change again", href: "/topic/example-two" },
      ],
      noTopics: "You follow no wave yet. Follow one from its page.",
    },
  },
});
