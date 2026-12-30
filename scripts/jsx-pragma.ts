import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const DICRANUM_PRAGMA = "/** @jsxImportSource dicranum */";
export const REACT_PRAGMA = "/** @jsxImportSource react */";

export function pragmaFor(path: string): string {
  return path.startsWith("packages/mail/") ? REACT_PRAGMA : DICRANUM_PRAGMA;
}

const SKIP = new Set(["node_modules", ".git", "dist", ".wrangler", ".wrangler-dist"]);

function tsxFiles(dir: string): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out = out.concat(tsxFiles(path));
    else if (name.endsWith(".tsx")) out.push(path);
  }
  return out;
}

export function pragmaProblems(root: string): string[] {
  const found: string[] = [];
  for (const top of ["apps", "packages", "scripts"]) {
    if (!existsSync(join(root, top))) continue;
    for (const file of tsxFiles(join(root, top))) {
      const path = relative(root, file);
      const want = pragmaFor(path);
      const first = readFileSync(file, "utf8").split(/\r?\n/, 1)[0];
      if (first !== want) found.push(`${path}: the first line is not ${want} (ADR 0020)`);
    }
  }
  return found;
}
