import { writeFileSync } from "node:fs";

export const FIRST_RELEASE = "bfeee66bfb8709c96428386dd394bd0056922f6d";
export const FIRST_SINCE = "1215dac09f69f1b93f3541dbd6293a8f873fe9ec";

export function pendingReleases(commits: string[], tagged: Set<string>): string[] {
  let last = -1;
  commits.forEach((c, i) => {
    if (tagged.has(c)) last = i;
  });
  return commits.slice(last + 1);
}

export interface Pr {
  number: number;
  title: string;
  labels: string[];
  base: string;
  head: string;
}

export type Bump = "major" | "minor" | "patch";

type Version = [number, number, number];

export function parseVersion(tag: string): Version | null {
  const m = /^v(\d+)\.(\d+)\.(\d+)$/.exec(tag);
  if (!m) return null;
  const v: Version = [Number(m[1]), Number(m[2]), Number(m[3])];
  return v[0] >= 1 ? v : null;
}

const compare = (a: Version, b: Version): number => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

export function latestTag(tags: string[]): string | null {
  let best: { tag: string; v: Version } | null = null;
  for (const tag of tags) {
    const v = parseVersion(tag);
    if (v && (!best || compare(v, best.v) > 0)) best = { tag, v };
  }
  return best?.tag ?? null;
}

const PATCH_LABELS = ["bug", "dependencies", "documentation"];

export function bumpOf(prs: Pr[]): Bump {
  if (prs.some((p) => p.labels.includes("release:major"))) return "major";
  const patchOnly = (p: Pr) =>
    p.labels.includes("release:patch") ||
    (!p.labels.includes("enhancement") && p.labels.some((l) => PATCH_LABELS.includes(l)));
  return prs.every(patchOnly) ? "patch" : "minor";
}

export function nextVersion(previous: string | null, bump: Bump): string {
  const v = previous ? parseVersion(previous) : null;
  if (!v) return "v1.0.0";
  if (bump === "major") return `v${v[0] + 1}.0.0`;
  if (bump === "minor") return `v${v[0]}.${v[1] + 1}.0`;
  return `v${v[0]}.${v[1]}.${v[2] + 1}`;
}

export function candidateNumbers(subjects: string[]): number[] {
  const seen = new Set<number>();
  for (const s of subjects) for (const m of s.matchAll(/#(\d+)\b/g)) seen.add(Number(m[1]));
  return [...seen].sort((a, b) => a - b);
}

export const isReleasePr = (p: Pr): boolean => p.base === "main" && p.head === "develop";

const SECTIONS: { title: string; label: string | null }[] = [
  { title: "Breaking changes", label: "release:major" },
  { title: "Features", label: "enhancement" },
  { title: "Fixes", label: "bug" },
  { title: "Site and UI", label: "ui" },
  { title: "Docs", label: "documentation" },
  { title: "Dependencies", label: "dependencies" },
  { title: "Other changes", label: null },
];

function line(title: string): string {
  return title
    .replace(/\s+/g, " ")
    .trim()
    .replace(/@(?=\w)/g, "@​");
}

export interface NotesInput {
  repo: string;
  previous: string | null;
  tag: string;
  prs: Pr[];
  migrations: string[];
  releasePr: Pr | null;
  runUrl: string | null;
}

export function notes(n: NotesInput): string {
  const server = "https://github.com";
  const out: string[] = [];
  const links: string[] = [];
  if (n.releasePr) links.push(`Release PR: #${n.releasePr.number}`);
  if (n.runUrl) links.push(`[Production deployment](${n.runUrl})`);
  if (n.previous)
    links.push(
      `[Compare with ${n.previous}](${server}/${n.repo}/compare/${n.previous}...${n.tag})`,
    );
  if (links.length > 0) out.push(links.join(" · "), "");

  out.push("## Migrations", "");
  if (n.migrations.length === 0) out.push("None.");
  else for (const m of n.migrations) out.push(`- \`${m}\``);
  out.push("");

  const changes = n.prs.filter((p) => !isReleasePr(p));
  const placed = new Set<number>();
  for (const s of SECTIONS) {
    const prs = changes.filter(
      (p) => !placed.has(p.number) && (s.label === null || p.labels.includes(s.label)),
    );
    if (prs.length === 0) continue;
    out.push(`## ${s.title}`, "");
    for (const p of prs) {
      placed.add(p.number);
      out.push(`- ${line(p.title)} (#${p.number})`);
    }
    out.push("");
  }
  if (changes.length === 0) out.push("No pull requests in this release.", "");

  out.push(
    "## Local mode",
    "",
    "Download the file for your OS below, unpack it and run `./breakerdelta` (`breakerdelta.exe` on Windows). " +
      "Data is kept in your user data folder; set `BD_DATA_DIR` to move it. " +
      "The macOS file is not signed: if macOS refuses to open it after a browser download, run " +
      "`xattr -d com.apple.quarantine ./breakerdelta` once.",
    "",
  );
  return out.join("\n");
}

function git(...args: string[]): string {
  const r = Bun.spawnSync(["git", ...args], { stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

const lines = (s: string): string[] => s.split("\n").filter((l) => l.length > 0);

async function readPr(
  repo: string,
  token: string,
  n: number,
): Promise<(Pr & { mergeSha: string | null }) | null> {
  const res = await fetch(`https://api.github.com/repos/${repo}/pulls/${n}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`pulls/${n}: HTTP ${res.status}`);
  const p = (await res.json()) as {
    number: number;
    title: string;
    merged_at: string | null;
    merge_commit_sha: string | null;
    labels: { name: string }[];
    base: { ref: string };
    head: { ref: string };
  };
  return {
    number: p.number,
    title: p.title,
    labels: p.labels.map((l) => l.name),
    base: p.base.ref,
    head: p.head.ref,
    mergeSha: p.merged_at ? p.merge_commit_sha : null,
  };
}

async function main(): Promise<void> {
  const [command, sha, out] = process.argv.slice(2);
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!sha || (command !== "pending" && command !== "notes") || (command === "notes" && !out)) {
    throw new Error("usage: bun scripts/release-notes.ts pending <sha> | notes <sha> <notes file>");
  }
  const head = git("rev-parse", `${sha}^{commit}`).trim();
  const isTagged = (c: string) => latestTag(lines(git("tag", "--points-at", c))) !== null;

  if (command === "pending") {
    const commits = lines(
      git("rev-list", "--first-parent", "--reverse", `${FIRST_RELEASE}^..${head}`),
    );
    if (commits[0] !== FIRST_RELEASE)
      throw new Error(`${head} is not on main after the first release`);
    for (const c of pendingReleases(commits, new Set(commits.filter(isTagged)))) console.log(c);
    return;
  }

  if (!out || !repo || !token)
    throw new Error("notes needs GITHUB_REPOSITORY and GITHUB_TOKEN set");
  if (isTagged(head)) throw new Error(`${head} already has a release tag`);
  const previous = latestTag(lines(git("tag", "--merged", head)));
  const start = previous ?? FIRST_SINCE;

  const range = new Set(lines(git("rev-list", `${start}..${head}`)));
  const prs: Pr[] = [];
  let releasePr: Pr | null = null;
  for (const n of candidateNumbers(lines(git("log", "--format=%s", `${start}..${head}`)))) {
    const p = await readPr(repo, token, n);
    if (!p?.mergeSha || !range.has(p.mergeSha)) continue;
    const { mergeSha, ...pr } = p;
    prs.push(pr);
    if (mergeSha === head && isReleasePr(pr)) releasePr = pr;
  }
  const migrations = lines(
    git(
      "diff",
      "--name-only",
      "--diff-filter=A",
      start,
      head,
      "--",
      "packages/db/migrations",
      "packages/private-db/migrations",
    ),
  ).filter((f) => f.endsWith(".sql"));

  const tag = nextVersion(previous, bumpOf(prs.filter((p) => !isReleasePr(p))));
  const server = process.env.GITHUB_SERVER_URL;
  const runId = process.env.DEPLOY_RUN_ID;
  const runUrl = server && runId ? `${server}/${repo}/actions/runs/${runId}` : null;
  writeFileSync(out, notes({ repo, previous, tag, prs, migrations, releasePr, runUrl }));
  console.log(tag);
}

if (import.meta.main) await main();
