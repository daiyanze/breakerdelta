import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { formatDifference } from "../apps/pipeline/src/core/rebuild.ts";
import { rebuildFile } from "../apps/pipeline/src/local/rebuild.ts";

export interface Io {
  out(line: string): void;
  env: Record<string, string | undefined>;
}

const defaultIo: Io = { out: (line) => console.log(line), env: process.env };

export async function main(argv: readonly string[], io: Io = defaultIo): Promise<number> {
  const { values } = parseArgs({
    args: [...argv],
    options: { "data-dir": { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) {
    io.out("usage: bun run rebuild [--data-dir <dir>]");
    return 0;
  }
  const dir = resolve(values["data-dir"] ?? io.env.BD_DATA_DIR ?? ".bd-data");
  const path = join(dir, "content.db");
  if (!existsSync(path)) {
    io.out(`no database at ${path}`);
    return 2;
  }
  const result = await rebuildFile(path);
  const summary = `${result.slots.length} slots, ${result.points} points, ${result.topics} topics`;
  if (result.differences.length === 0) {
    io.out(`rebuild matches: ${summary}`);
    return 0;
  }
  io.out(`rebuild differs: ${result.differences.length} differences (${summary})`);
  for (const d of result.differences) io.out(formatDifference(d));
  return 1;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
