import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED = ["run", "review", "code-review"];

function frontmatter(text: string): Record<string, unknown> | string {
  const block = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---(\n|$)/)?.[1];
  if (block === undefined) return "SKILL.md does not start with frontmatter";
  let parsed: unknown;
  try {
    parsed = Bun.YAML.parse(block);
  } catch (err) {
    return `frontmatter is not valid YAML (${err instanceof Error ? err.message : String(err)})`;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    return "frontmatter is not a mapping";
  }
  return parsed as Record<string, unknown>;
}

function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function isLink(path: string): boolean {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch {
    return false;
  }
}

export function skillProblems(skillsDir: string): string[] {
  const problems: string[] = [];
  for (const entry of readdirSync(skillsDir, { withFileTypes: true })) {
    const folder = join(skillsDir, entry.name);
    if (entry.isSymbolicLink() && !existsSync(folder)) {
      problems.push(`${entry.name}: broken link`);
      continue;
    }
    if (!isFolder(folder)) continue;
    const file = join(folder, "SKILL.md");
    if (!existsSync(file)) {
      problems.push(`${entry.name}: no SKILL.md`);
      continue;
    }
    const fields = frontmatter(readFileSync(file, "utf8"));
    if (typeof fields === "string") {
      problems.push(`${entry.name}: ${fields}`);
      continue;
    }
    if (fields.name !== entry.name) {
      problems.push(`${entry.name}: name is ${JSON.stringify(fields.name)}, must match the folder`);
    }
    if (!NAME.test(entry.name) || entry.name.length > 64) {
      problems.push(`${entry.name}: name must be lowercase words joined by "-", 64 chars at most`);
    }
    if (RESERVED.includes(entry.name)) {
      problems.push(`${entry.name}: a runtime already ships a skill with this name`);
    }
    const description = fields.description;
    if (typeof description !== "string" || description.trim() === "") {
      problems.push(`${entry.name}: no description text, so Pi will not load it`);
    } else if (description.length > 1024) {
      problems.push(`${entry.name}: description is over 1024 characters`);
    }
  }
  return problems;
}

export function wiringProblems(root: string): string[] {
  const problems: string[] = [];
  if (!existsSync(join(root, "AGENTS.md"))) problems.push("AGENTS.md is missing");
  if (existsSync(join(root, "AGENTS.override.md"))) {
    problems.push("AGENTS.override.md outranks AGENTS.md in Pi and Codex: remove it");
  }
  const claude = existsSync(join(root, "CLAUDE.md"))
    ? readFileSync(join(root, "CLAUDE.md"), "utf8")
    : "";
  const lines = claude.split("\n").filter((line) => line.trim() !== "");
  if (lines[0]?.trim() !== "@AGENTS.md") {
    problems.push("CLAUDE.md must start with the line @AGENTS.md");
  }
  if (lines.length > 5 || lines.some((line) => line.startsWith("#"))) {
    problems.push("CLAUDE.md must only import AGENTS.md: put rules in AGENTS.md");
  }
  for (const copy of [".claude/skills", ".agents/skills"]) {
    if (existsSync(join(root, copy)) || isLink(join(root, copy))) {
      problems.push(`${copy} copies skills the onus plugin provides: remove it`);
    }
  }
  return problems;
}
