import { existsSync, readFileSync } from "node:fs";
import type { RunReport } from "../apps/pipeline/src/core/report.ts";

const DAY_MS = 86_400_000;

export function isoWeek(ms: number): string {
  const d = new Date(ms);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const weekday = (new Date(day).getUTCDay() + 6) % 7;
  const thursday = new Date(day + (3 - weekday) * DAY_MS);
  const year = thursday.getUTCFullYear();
  const week = Math.floor((thursday.getTime() - Date.UTC(year, 0, 1)) / DAY_MS / 7) + 1;
  return `${year}-W${String(week).padStart(2, "0")}`;
}

export function issueTitle(ms: number): string {
  return `Weekly self-check ${isoWeek(ms)}`;
}

export interface Outdated {
  name: string;
  current: string;
  update: string;
  latest: string;
  workspace: string | null;
}

function word(v: unknown): string {
  const s = String(v ?? "");
  return /^[\w.+-]{1,100}$/.test(s) ? s : "?";
}

function pkg(v: unknown): string {
  const s = String(v ?? "");
  return /^(@[\w.-]+\/)?[\w.^~+-]{1,100}( \((dev|peer|optional)\))?$/.test(s) ? s : "?";
}

function num(v: unknown): string {
  return typeof v === "number" && Number.isFinite(v) ? String(v) : "?";
}

export function parseOutdated(text: string): Outdated[] {
  const rows: Outdated[] = [];
  let header: string[] | null = null;
  for (const line of text.split("\n")) {
    if (!line.startsWith("|") || /^\|[-|]+\|?\s*$/.test(line)) continue;
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells[0] === "Package") {
      header = cells.map((c) => c.toLowerCase());
      continue;
    }
    if (!header) continue;
    const at = (name: string) => {
      const i = header?.indexOf(name) ?? -1;
      return i < 0 ? "" : (cells[i] ?? "");
    };
    const ws = at("workspace");
    rows.push({
      name: pkg(at("package")),
      current: pkg(at("current")),
      update: pkg(at("update")),
      latest: pkg(at("latest")),
      workspace: ws ? pkg(ws) : null,
    });
  }
  return rows;
}

function table(head: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.join(" | ")} |`;
  return [line(head), line(head.map(() => "---")), ...rows.map(line)].join("\n");
}

const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function sourceHealth(report: Partial<RunReport>): string {
  const sources = list(report.sources) as RunReport["sources"];
  if (sources.length === 0) return "No fetch group was scanned in the window.";
  const missing = sources.filter((s) => s.missed > 0).length;
  return [
    `${missing} of ${sources.length} fetch groups missed at least one scan.`,
    "",
    table(
      ["Group", "Scans", "Good", "Missed", "Items", "Last good slot"],
      sources.map((s) => [
        s.missed > 0 ? `**${word(s.group)}**` : word(s.group),
        num(s.scans),
        num(s.ok),
        num(s.missed),
        num(s.items),
        s.lastOkSlot === null ? "never" : word(s.lastOkSlot),
      ]),
    ),
  ].join("\n");
}

function runs(report: Partial<RunReport>): string {
  const r = report.runs;
  const steps = (list(report.steps) as RunReport["steps"]).filter((s) => s.failed > 0);
  return [
    r
      ? `- Runs: ${num(r.total)} (done ${num(r.done)}, failed ${num(r.failed)}, running ${num(r.running)})`
      : "- Runs: ?",
    r
      ? `- Longest run: ${r.maxDurationMs === null ? "none finished" : `${num(r.maxDurationMs)} ms`}`
      : "",
    "",
    steps.length === 0
      ? "No step failed."
      : table(
          ["Step with failures", "Failed", "Done", "Attempts"],
          steps.map((s) => [word(s.step), num(s.failed), num(s.done), num(s.attempts)]),
        ),
  ]
    .filter((l, i, all) => l !== "" || all[i - 1] !== "")
    .join("\n");
}

function dependencies(outdated: Outdated[] | null): string {
  if (outdated === null) {
    return "**Dependency status is unknown:** `bun outdated` failed or did not run.";
  }
  if (outdated.length === 0) return "Every dependency is at its latest version.";
  return table(
    ["Package", "Current", "Update", "Latest", "Workspace"],
    outdated.map((o) => [o.name, o.current, o.update, o.latest, o.workspace ?? "root"]),
  );
}

export interface SelfCheckInput {
  report: Partial<RunReport> | null;
  status: number;
  outdated: Outdated[] | null;
}

export function issueBody({ report, status, outdated }: SelfCheckInput): string {
  const w = report?.window;
  const parts = [
    "The weekly self-check (`.github/workflows/self-check.yml`, #86): the run report and dependency updates.",
    "",
  ];
  if (report === null) {
    parts.push(
      `**The run report could not be read** (HTTP ${status || "none"}). Check \`REPORT_URL\`, the \`REPORT_TOKEN\` secret and that the pipeline answers \`/__report\`.`,
      "",
    );
  } else {
    parts.push(
      `Window: ${num(w?.days)} UTC days, ${word(w?.fromDay)} to ${word(w?.toDay)}.`,
      "",
      "## Source health",
      "",
      sourceHealth(report),
      "",
      "## Runs",
      "",
      runs(report),
      "",
    );
  }
  parts.push("## Dependency updates", "", dependencies(outdated), "");
  return parts.join("\n");
}

export function readOutdated(path: string): Outdated[] | null {
  if (!existsSync(path)) return null;
  const text = readFileSync(path, "utf8");
  return text.trim() === "" ? null : parseOutdated(text);
}

function readReport(path: string, status: number): Partial<RunReport> | null {
  if (status !== 200 || !existsSync(path)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(path, "utf8"));
    return parsed && typeof parsed === "object" ? (parsed as Partial<RunReport>) : null;
  } catch {
    return null;
  }
}

if (import.meta.main) {
  const [mode, reportPath, statusText, outdatedPath] = process.argv.slice(2);
  if (mode === "title") {
    console.log(issueTitle(Date.now()));
  } else if (mode === "body" && reportPath && outdatedPath) {
    const status = Number(statusText) || 0;
    const outdated = readOutdated(outdatedPath);
    console.log(issueBody({ report: readReport(reportPath, status), status, outdated }));
  } else {
    console.error(
      "usage: bun scripts/self-check.ts title | body <report.json> <status> <outdated.txt>",
    );
    process.exit(2);
  }
}
