import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { KeyStore } from "@bd/ports";

export const KEYS_FILE = "keys.env";

const NAME = /^[A-Z][A-Z0-9_]*$/;

function readKeys(path: string): Map<string, string> {
  const keys = new Map<string, string>();
  if (!existsSync(path)) return keys;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const at = line.indexOf("=");
    if (at <= 0) continue;
    const name = line.slice(0, at).trim();
    if (NAME.test(name)) keys.set(name, line.slice(at + 1).trim());
  }
  return keys;
}

function writeKey(path: string, name: string, key: string): void {
  if (!NAME.test(name)) throw new Error(`not a key name: ${name}`);
  if (/[\r\n]/.test(key)) throw new Error("a key is one line");
  const keys = readKeys(path);
  keys.set(name, key.trim());
  const text = [...keys].map(([n, k]) => `${n}=${k}`).join("\n");
  const temp = `${path}.tmp`;
  writeFileSync(temp, `${text}\n`, { mode: 0o600 });
  chmodSync(temp, 0o600);
  renameSync(temp, path);
}

export function ensureKey(
  dataDir: string,
  name: string,
  make: () => string,
  env: Record<string, string | undefined> = process.env,
): string {
  const found = localKeys(dataDir, env).read(name);
  if (found !== undefined && found !== "") return found;
  const key = make();
  writeKey(join(dataDir, KEYS_FILE), name, key);
  return key;
}

export interface LocalKeys {
  store: KeyStore;
  read(name: string): string | undefined;
}

export function localKeys(
  dataDir: string,
  env: Record<string, string | undefined> = process.env,
): LocalKeys {
  const path = join(dataDir, KEYS_FILE);
  return {
    store: {
      kind: "file",
      async put(name, key) {
        writeKey(path, name, key);
      },
    },
    read(name) {
      const fromEnv = env[name];
      if (typeof fromEnv === "string" && fromEnv !== "") return fromEnv;
      return readKeys(path).get(name);
    },
  };
}
