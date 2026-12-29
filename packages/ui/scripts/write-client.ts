import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { buildClient } from "../src/build/index.ts";

export async function writeClient(dir: string): Promise<string[]> {
  if (basename(dir) !== "client") throw new Error(`not a client folder: ${dir}`);
  rmSync(dir, { recursive: true, force: true });
  const written: string[] = [];
  for (const file of await buildClient()) {
    const path = join(dir, file.path);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, file.body);
    written.push(path);
  }
  return written;
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (dir === undefined) {
    console.error("usage: bun packages/ui/scripts/write-client.ts <dir>");
    process.exit(2);
  }
  for (const path of await writeClient(resolve(dir))) console.log(`[client] wrote ${path}`);
}
