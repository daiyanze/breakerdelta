import { join } from "node:path";

export const BINDING = "DB";
export const PRIVATE_BINDING = "PRIVATE_DB";
export const CONFIGS = ["apps/pipeline/wrangler.jsonc", "apps/web/wrangler.jsonc"] as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface D1Entry {
  binding?: unknown;
  database_name?: unknown;
  database_id?: unknown;
}

export function binds(text: string, binding: string): boolean {
  const config = Bun.JSONC.parse(text) as { d1_databases?: D1Entry[] };
  return (config.d1_databases ?? []).some((d) => d.binding === binding);
}

function entryOf(text: string, binding: string = BINDING): { name: string; id: string } {
  const config = Bun.JSONC.parse(text) as { d1_databases?: D1Entry[] };
  const entry = (config.d1_databases ?? []).find((d) => d.binding === binding);
  if (!entry) throw new Error(`no top-level d1_databases entry with binding ${binding}`);
  const { database_name: name, database_id: id } = entry;
  if (typeof name !== "string" || name === "") {
    throw new Error(`the ${binding} entry has no database_name`);
  }
  if (typeof id !== "string" || id === "") {
    throw new Error(`the ${binding} entry of ${name} has no database_id`);
  }
  return { name, id };
}

export function databaseName(text: string, binding: string = BINDING): string {
  return entryOf(text, binding).name;
}

export function databaseId(listOutput: string, name: string): string {
  const start = listOutput.indexOf("[");
  if (start < 0) throw new Error("no JSON list on stdin: pipe `wrangler d1 list --json` into it");
  const list: unknown = JSON.parse(listOutput.slice(start));
  if (!Array.isArray(list)) throw new Error("stdin is not a list of databases");
  const found = list.find(
    (d): d is { uuid: string } =>
      typeof d === "object" && d !== null && (d as { name?: unknown }).name === name,
  );
  if (!found) {
    throw new Error(
      `this account has no database named ${name}: run \`wrangler d1 create ${name}\` first`,
    );
  }
  if (typeof found.uuid !== "string" || !UUID.test(found.uuid)) {
    throw new Error(`the database ${name} has no ID in the list`);
  }
  return found.uuid;
}

export function withDatabaseId(text: string, id: string, binding: string = BINDING): string {
  const { id: old } = entryOf(text, binding);
  if (old === id) return text;
  const quoted = `"${old}"`;
  const count = text.split(quoted).length - 1;
  if (count !== 1)
    throw new Error(`expected the ID ${old} once in the file, found it ${count} times`);
  return text.replace(quoted, `"${id}"`);
}

export function useDatabase(
  configs: Record<string, string>,
  listOutput: string,
): {
  name: string;
  id: string;
  texts: Record<string, string>;
  private: { name: string; id: string }[];
} {
  const names = Object.entries(configs).map(([path, text]) => [path, databaseName(text)]);
  const name = names[0]?.[1];
  if (name === undefined) throw new Error("no configuration to change");
  const other = names.find(([, n]) => n !== name);
  if (other) {
    throw new Error(
      `${names[0]?.[0]} binds ${name} but ${other[0]} binds ${other[1]}: name the same database in both`,
    );
  }
  const id = databaseId(listOutput, name);
  const privates: { name: string; id: string }[] = [];
  const texts = Object.fromEntries(
    Object.entries(configs).map(([path, text]) => {
      let next = withDatabaseId(text, id);
      if (binds(next, PRIVATE_BINDING)) {
        const privateName = databaseName(next, PRIVATE_BINDING);
        const privateId = databaseId(listOutput, privateName);
        next = withDatabaseId(next, privateId, PRIVATE_BINDING);
        privates.push({ name: privateName, id: privateId });
      }
      return [path, next];
    }),
  );
  return { name, id, texts, private: privates };
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  try {
    const configs: Record<string, string> = {};
    for (const path of CONFIGS) configs[path] = await Bun.file(join(root, path)).text();
    const result = useDatabase(configs, await Bun.stdin.text());
    for (const [path, text] of Object.entries(result.texts))
      await Bun.write(join(root, path), text);
    console.log(`${CONFIGS.join(" and ")} now bind ${result.name} ${result.id}`);
    for (const p of result.private) console.log(`and ${PRIVATE_BINDING} is ${p.name} ${p.id}`);
  } catch (err) {
    console.error(`use-database: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }
}
