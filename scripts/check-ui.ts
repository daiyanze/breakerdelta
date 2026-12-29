import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { parseSync } from "oxc-parser";
import { THREE_COLUMNS_FROM, TWO_COLUMNS_FROM } from "../packages/ui/src/tokens/supplement.ts";
import { hardCodedColors } from "./check-colors.ts";
import { pragmaProblems } from "./jsx-pragma.ts";

export type Rule =
  | "colour"
  | "size"
  | "font"
  | "global"
  | "inner-html"
  | "island-import"
  | "app-css"
  | "pragma"
  | "parse";

export interface Exception {
  file: string;
  rule: Rule;
  reason: string;
  text?: RegExp;
}

export const EXCEPTIONS: readonly Exception[] = [
  {
    file: "packages/ui/src/runtime/Document.tsx",
    rule: "inner-html",
    text: /^<script>\{THEME_SCRIPT\}<\/script>$/,
    reason:
      "the constant theme script, applied before first paint (ADR 0020, sections 2 and 4); one of the two uses the ADR allows",
  },
  {
    file: "packages/ui/src/runtime/Document.tsx",
    rule: "inner-html",
    text: /^<script type="application\/ld\+json">\{jsonLd\(props\.data\)\}<\/script>$/,
    reason:
      "the page's JSON-LD, written only by Document's escaping serializer `jsonLd` (#71; ADR 0020, section 2, amended by the owner on 2026-12-05); the other use the ADR allows",
  },
  {
    file: "packages/ui/src/runtime/theme.ts",
    rule: "global",
    reason:
      "THEME_SCRIPT is the text of that script, which runs in the browser before any island; it is a string here, not a call",
  },
  {
    file: "packages/ui/src/testing/dom.ts",
    rule: "global",
    reason:
      "it makes the document the islands' tests run in; only tests import it, and no page or island does",
  },
  {
    file: "packages/ui/src/styles/checks.ts",
    rule: "size",
    reason:
      'the design rule "no type under 13px" names its limit in the message it reports; it checks the sheet and styles nothing',
  },
  {
    file: "packages/ui/src/styles/checks.ts",
    rule: "font",
    reason:
      "the tabular-figures rule quotes the `font` shorthand it found in the message it reports; it checks the sheet and styles nothing",
  },
  {
    file: "apps/web/src/core/icon.ts",
    rule: "app-css",
    reason:
      "the SVG icons carry their styles inside, since most are served as files of their own and cannot link ui.css (ADR 0020, section 4) until an Icon primitive exists",
  },
];

export const BREAKPOINTS: readonly string[] = [TWO_COLUMNS_FROM, THREE_COLUMNS_FROM];

const UI = [/^apps\/(web|landing|docs)\/src\//, /^packages\/ui\/src\/(?!tokens\/)/];
const APP_SRC = /^apps\/[^/]+\/src\//;
const TEST = /\.test\.tsx?$/;
const CODE = /\.(ts|tsx)$/;

const SIZE = /(?<![\w.#-])-?\d*\.?\d+(?:px|rem)\b/g;
const FONT_FAMILY =
  /(?<![\w-])font-?family\b["']?\s*:\s*(?!\s*["'`]?\s*(?:var\(|inherit\b|initial\b|unset\b|revert\b))[^;}\n]*/gi;
const FONT_SHORTHAND = /(?<![\w-])font\s*:\s*([^;}\n]*)/gi;
const FONT_KEYWORDS =
  /\b(?:normal|italic|oblique|small-caps|bold|bolder|lighter|inherit|initial|unset|revert|caption|icon|menu|message-box|small-caption|status-bar|(?:ultra-|extra-|semi-)?(?:condensed|expanded))\b/gi;

const SIZE_KEYWORDS = /\b(?:xx?x?-small|xx?x?-large|small|medium|large|smaller|larger|math)\b/gi;

export function fontNamed(value: string): boolean {
  let rest = value;
  for (let before = ""; before !== rest; ) {
    before = rest;
    rest = rest.replace(/[\w-]+\([^()]*\)/g, " ");
  }
  rest = rest
    .replace(/-?\d*\.?\d+[a-z%]*/gi, " ")
    .replace(FONT_KEYWORDS, " ")
    .replace(SIZE_KEYWORDS, " ")
    .replace(/["'`]\s*$|^\s*["'`]/g, " ")
    .replace(/[/,\s]/g, "");
  return rest !== "";
}

const GLOBAL =
  /(?<![\w.$])(?:document|window)\s*(?:\.|\?\.|\[)|\bglobalThis\.(?:document|window)\b/g;
const INNER_HTML =
  /<script\b(?![^>]*\/>)|(?<![\w.$])raw\s*\(|<Html\b|(?<![\w.$])html`|\b(?:toHtml|innerHTML|dangerouslySetInnerHTML)\b/g;
const RAW_NAMES = /^(?:type\s+)?(?:raw|Raw|html|Html|toHtml|mount)\b/;
const DICRANUM_IMPORT =
  /\bimport\s+(?!type\b)(?:\{([^}]*)\}|(\*\s*as\s+\w+))\s*from\s*["']dicranum(?:\/[\w-]+)?["']/g;
const STYLE_ATTR = /(?<![\w-])style\s*=|<style\b/g;
const CLASS_RULE = /(?<![\w$)\]])\.[A-Za-z][\w-]*\s*\{|@(?:media|layer|font-face|container)\b/g;
const QUERY = /@(?:media|container)\b/;
const CONTRACTS_VALUE =
  /\b(?:import|export)\s+(?!type\b)[^;]*?\bfrom\s*["']@bd\/contracts(?:\/[^"']*)?["']|\bimport\s*\(?\s*["']@bd\/contracts/g;

export interface Piece {
  text: string;
  line: number;
  fontOnly?: boolean;
}

export interface Read {
  code: string;
  pieces: Piece[];
}

interface Node {
  type: string;
  start: number;
  end: number;
  [key: string]: unknown;
}

interface Quasi extends Node {
  value: { raw: string };
  tail: boolean;
}

const HOLE = "var(--hole)";

export class ParseError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(message);
  }
}

function lineFinder(source: string): (offset: number) => number {
  const starts = [0];
  for (let k = source.indexOf("\n"); k !== -1; k = source.indexOf("\n", k + 1)) starts.push(k + 1);
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((starts[mid] ?? 0) <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

const isString = (n: Node) => n.type === "Literal" && typeof n.value === "string";

export function readSource(path: string, source: string): Read {
  const out = source.split("");
  const blank = (from: number, to: number) => {
    for (let k = from; k < to; k += 1) if (out[k] !== "\n") out[k] = " ";
  };
  if (path.endsWith(".css")) {
    for (const m of source.matchAll(/\/\*[\s\S]*?\*\//g)) blank(m.index, m.index + m[0].length);
    const code = out.join("");
    return { code, pieces: [{ text: code, line: 1 }] };
  }
  const lineOf = lineFinder(source);
  const result = parseSync(path, source, {
    sourceType: "module",
    lang: path.endsWith(".tsx") ? "tsx" : "ts",
    preserveParens: false,
  });
  const error = result.errors.find((e) => e.severity === "Error");
  if (error !== undefined) {
    throw new ParseError(error.message, lineOf(error.labels[0]?.start ?? 0));
  }
  for (const c of result.comments) blank(c.start, c.end);
  const pieces: Piece[] = [];
  const lineAt = (node: Node) => lineOf(node.start);
  const inner = (n: Node): string => {
    if (n.type !== "TemplateLiteral") return source.slice(n.start + 1, n.end - 1);
    const quasis = n.quasis as Quasi[];
    const textEnd = (q: Quasi) => q.end - (q.tail ? 1 : 2);
    let text = "";
    quasis.forEach((q, i) => {
      text += q.value.raw;
      const next = quasis[i + 1];
      if (next === undefined) return;
      const hole = source.slice(textEnd(q), textEnd(next) - next.value.raw.length);
      text += HOLE + "\n".repeat(hole.split("\n").length - 1);
    });
    return text;
  };
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const n of node) visit(n);
      return;
    }
    if (node === null || typeof node !== "object" || !("type" in node)) return;
    const n = node as Node;
    if (isString(n) || n.type === "TemplateLiteral") {
      pieces.push({ text: inner(n), line: lineAt(n) });
    } else if (n.type === "Property" && n.kind === "init" && !n.method && !n.computed) {
      const key = n.key as Node;
      const name =
        key.type === "Identifier" ? String(key.name) : isString(key) ? String(key.value) : "";
      let v = n.value as Node;
      while (
        v.type === "TSAsExpression" ||
        v.type === "TSSatisfiesExpression" ||
        v.type === "TSTypeAssertion" ||
        v.type === "TSNonNullExpression"
      ) {
        v = v.expression as Node;
      }
      if (/^(?:font-?family|font)$/i.test(name)) {
        if (isString(v) || v.type === "TemplateLiteral") {
          const q = source[v.start] ?? '"';
          pieces.push({
            text: `${name}: ${q}${inner(v)}${q}`,
            line: lineAt(v),
            fontOnly: true,
          });
        }
      }
    }
    for (const child of Object.values(n)) {
      if (child !== null && typeof child === "object") visit(child);
    }
  };
  visit(result.program);
  return { code: out.join(""), pieces };
}

const SKIP = new Set(["node_modules", ".git", "dist", ".wrangler", ".wrangler-dist", "public"]);

type ReadDir = (path: string) => string[];

function walk(root: string, dir: string, readdir: ReadDir): string[] {
  const full = join(root, dir);
  if (!existsSync(full)) return [];
  return readdir(full).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = dir === "" ? name : `${dir}/${name}`;
    return statSync(join(root, path)).isDirectory() ? walk(root, path, readdir) : [path];
  });
}

const byPath = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function listFiles(root: string, readdir: ReadDir = readdirSync): string[] {
  const git = spawnSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
  });
  if (git.status === 0 && existsSync(join(root, ".git"))) {
    return git.stdout
      .split("\n")
      .filter((p) => /^(apps|packages)\//.test(p) && existsSync(join(root, p)))
      .sort(byPath);
  }
  return [...walk(root, "apps", readdir), ...walk(root, "packages", readdir)].sort(byPath);
}

interface Found {
  file: string;
  line?: number | undefined;
  rule: Rule;
  message: string;
  text?: string;
}

function scan(root: string, files: readonly string[]): Found[] {
  const found: Found[] = [];
  const add = (
    file: string,
    line: number | undefined,
    rule: Rule,
    message: string,
    text?: string,
  ) => found.push({ file, line, rule, message, ...(text === undefined ? {} : { text }) });

  for (const file of files) {
    if (TEST.test(file)) continue;
    const inUi = UI.some((r) => r.test(file));
    const inApp = APP_SRC.test(file);
    const isCss = file.endsWith(".css");
    const isCode = CODE.test(file);

    if (file.startsWith("apps/") && isCss) {
      add(file, undefined, "app-css", "a .css file in an app: styles live in @bd/ui");
    }
    if (!(inUi || inApp) || !(isCss || isCode)) continue;

    const text = readFileSync(join(root, file), "utf8");
    const lines = found.length;
    let read: Read;
    try {
      read = readSource(file, text);
    } catch (e) {
      const line = e instanceof ParseError ? e.line : undefined;
      add(file, line, "parse", `could not be parsed: ${(e as Error).message}`);
      continue;
    }
    for (const piece of read.pieces) {
      piece.text.split("\n").forEach((line, i) => {
        const at = piece.line + i;
        if (inUi && !piece.fontOnly) {
          for (const m of line.matchAll(SIZE)) {
            if (QUERY.test(line) && BREAKPOINTS.includes(m[0])) continue;
            add(file, at, "size", `"${m[0]}" (use a size token from tokens.json)`);
          }
        }
        if (inUi) {
          for (const m of line.matchAll(FONT_FAMILY)) {
            add(file, at, "font", `"${m[0].trim()}" (use a font token)`);
          }
          for (const m of line.matchAll(FONT_SHORTHAND)) {
            if (!fontNamed(m[1] ?? "")) continue;
            add(file, at, "font", `"${m[0].trim()}" names a font (use a font token)`);
          }
        }
        if (inApp && isCode && !piece.fontOnly) {
          for (const m of line.matchAll(CLASS_RULE)) {
            add(file, at, "app-css", `"${m[0].trim()}" is CSS in an app: use a @bd/ui component`);
          }
        }
      });
    }
    if (isCode) {
      for (const m of read.code.matchAll(DICRANUM_IMPORT)) {
        const names = m[2] ?? m[1]?.split(",").find((n) => RAW_NAMES.test(n.trim()));
        if (names === undefined) continue;
        const at = read.code.slice(0, m.index).split("\n").length;
        add(
          file,
          at,
          "inner-html",
          `imports "${names.trim()}" of dicranum, which writes unescaped`,
        );
      }
      read.code.split("\n").forEach((line, i) => {
        const at = i + 1;
        if (!file.endsWith(".island.tsx")) {
          for (const m of line.matchAll(GLOBAL)) {
            add(
              file,
              at,
              "global",
              `"${m[0]}" outside an island (only *.island.tsx runs in the browser)`,
            );
          }
        }
        const uses = [...line.matchAll(INNER_HTML)];
        uses.forEach((m, i) => {
          const own = line.slice(m.index, uses[i + 1]?.index ?? line.length);
          add(file, at, "inner-html", `"${m[0]}" is written unescaped`, own);
        });
        if (inApp) {
          for (const m of line.matchAll(STYLE_ATTR)) {
            add(file, at, "app-css", `"${m[0]}" in an app: use a @bd/ui component`);
          }
        }
      });
    }

    found.splice(
      lines,
      found.length - lines,
      ...found.slice(lines).sort((a, b) => (a.line ?? 0) - (b.line ?? 0)),
    );

    if (file.startsWith("packages/ui/src/") && file.endsWith(".island.tsx")) {
      islandImports(file, text, add);
    }
  }
  return found;
}

const transpiler = new Bun.Transpiler({ loader: "tsx" });

function islandImports(
  file: string,
  text: string,
  add: (file: string, line: number | undefined, rule: Rule, message: string) => void,
) {
  for (const imp of transpiler.scanImports(text)) {
    if (/\.island(\.tsx?|\.js)?$/.test(imp.path)) {
      add(
        file,
        lineOf(text, imp.path),
        "island-import",
        `imports the island ${imp.path}: an island imports no island`,
      );
    }
  }
  for (const m of text.matchAll(CONTRACTS_VALUE)) {
    const line = text.slice(0, m.index).split("\n").length;
    add(
      file,
      line,
      "island-import",
      "imports a value from @bd/contracts: an island takes types only (import type)",
    );
  }
}

function lineOf(text: string, needle: string): number | undefined {
  const at = text.indexOf(needle);
  return at === -1 ? undefined : text.slice(0, at).split("\n").length;
}

const format = (f: Found) =>
  `${f.file}${f.line === undefined ? "" : `:${f.line}`}: ${f.rule}: ${f.message}`;

export function uiProblems(
  root: string,
  files: readonly string[] = listFiles(root),
  exceptions: readonly Exception[] = EXCEPTIONS,
): string[] {
  const found = [...scan(root, files)];
  const used = new Set<Exception>();
  const kept = found.filter((f) => {
    const e = exceptions.find(
      (x) =>
        x.file === f.file &&
        x.rule === f.rule &&
        (x.text === undefined || (f.text !== undefined && x.text.test(f.text))),
    );
    if (e === undefined) return true;
    used.add(e);
    return false;
  });
  const out = kept.map(format);
  for (const c of hardCodedColors(root)) out.push(c.replace(/^([^:]+:\d+): /, "$1: colour: "));
  for (const p of pragmaProblems(root)) out.push(p.replace(/^([^:]+): /, "$1: pragma: "));
  for (const e of exceptions) {
    if (!used.has(e)) {
      out.push(
        `scripts/check-ui.ts: the exception for ${e.rule} in ${e.file} matches nothing: remove it`,
      );
    }
  }
  return out;
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  const found = uiProblems(root);
  for (const line of found) console.error(line);
  if (found.length > 0) process.exit(1);
  console.log("check-ui: pages use Tide Paper tokens and components");
}
