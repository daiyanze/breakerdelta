import type { Edition, Language } from "@bd/contracts";
import type { JSX } from "dicranum/jsx-runtime";
import type { Beat } from "./beats.ts";
import { homePage } from "./pages/home.tsx";
import type { SignupResult } from "./subscribe.ts";

export interface RouteContext {
  lang: Language;
  origin: string;
  beat: Beat;
  live: readonly LiveBeat[];
  beats: readonly Beat[];
  result?: SignupResult;
  now: number;
}

export interface LiveBeat {
  beat: Beat;
  board: Edition | null;
}

export interface Route {
  pattern: URLPattern;
  handle: (ctx: RouteContext) => JSX.Element;
}

export const ROUTES: readonly Route[] = [
  { pattern: new URLPattern({ pathname: "/" }), handle: (ctx) => homePage(ctx) },
];

export function match(path: string): Route | null {
  return ROUTES.find((route) => route.pattern.test({ pathname: path })) ?? null;
}
