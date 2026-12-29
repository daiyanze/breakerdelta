import { join, resolve } from "node:path";

export const APP_FOLDER = "breakerdelta";
export const OLD_APP_FOLDER = "breaker-delta";

export interface DataDirInput {
  env: Readonly<Record<string, string | undefined>>;
  platform: NodeJS.Platform;
  home: string;
  compiled: boolean;
  exists?: (path: string) => boolean;
}

export function isCompiled(modulePath: string): boolean {
  return /^\/\$bunfs\/|^[A-Za-z]:[\\/]~BUN[\\/]/.test(modulePath);
}

export function userDataRoot({ env, platform, home }: Omit<DataDirInput, "compiled">): string {
  if (platform === "darwin") return join(home, "Library", "Application Support");
  if (platform === "win32") return env.LOCALAPPDATA || join(home, "AppData", "Local");
  const xdg = env.XDG_DATA_HOME;
  return xdg?.startsWith("/") ? xdg : join(home, ".local", "share");
}

export function dataDir(input: DataDirInput): string {
  if (input.env.BD_DATA_DIR) return resolve(input.env.BD_DATA_DIR);
  if (!input.compiled) return resolve(".bd-data");
  const root = userDataRoot(input);
  const folder = join(root, APP_FOLDER);
  const old = join(root, OLD_APP_FOLDER);
  if (input.exists && !input.exists(folder) && input.exists(old)) return old;
  return folder;
}
