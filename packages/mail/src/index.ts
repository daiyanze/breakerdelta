import { render } from "@react-email/render";
import type { ReactElement } from "react";
import { createElement } from "react";
import { Alert, type AlertData } from "./Alert.tsx";
import { Confirm, type ConfirmData } from "./Confirm.tsx";
import { Monthly, type MonthlyData } from "./Monthly.tsx";
import { Morning, type MorningData } from "./Morning.tsx";
import { Weekly, type WeeklyData } from "./Weekly.tsx";

export type { AlertData } from "./Alert.tsx";
export type { ConfirmData, ConfirmStrings } from "./Confirm.tsx";
export type { MonthlyData } from "./Monthly.tsx";
export type { MorningData, WaveLine } from "./Morning.tsx";
export type { Frame, Link } from "./Shell.tsx";
export type { WeeklyData } from "./Weekly.tsx";

const KEEP_CASE = (["h1", "h2", "h3"] as const).map((selector) => ({
  selector,
  options: { uppercase: false },
}));

export interface Rendered {
  html: string;
  text: string;
}

async function both(email: ReactElement): Promise<Rendered> {
  const [html, text] = await Promise.all([
    render(email),
    render(email, { plainText: true, htmlToTextOptions: { selectors: KEEP_CASE } }),
  ]);
  return { html, text };
}

export function renderConfirm(data: ConfirmData): Promise<Rendered> {
  return both(createElement(Confirm, { data }));
}

export function renderMorning(data: MorningData): Promise<Rendered> {
  return both(createElement(Morning, { data }));
}

export function renderWeekly(data: WeeklyData): Promise<Rendered> {
  return both(createElement(Weekly, { data }));
}

export function renderAlert(data: AlertData): Promise<Rendered> {
  return both(createElement(Alert, { data }));
}

export function renderMonthly(data: MonthlyData): Promise<Rendered> {
  return both(createElement(Monthly, { data }));
}
