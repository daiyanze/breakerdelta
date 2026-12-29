import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

interface Rule {
  dir: string;
  allow: RegExp[];
  reach?: string[];
  testsReach?: string[];
  data?: string[];
  allowUnder?: { dir: string; allow: RegExp[] }[];
  onlyListedData?: true;
  why: string;
}

const PORTS = /^@bd\/ports(\/conformance)?$/;
const DRIZZLE = /^drizzle-orm(\/sqlite-core|\/sqlite-proxy)?$/;
const DB_BUN = /^@bd\/db\/bun$/;
const DB_D1 = /^@bd\/db\/d1$/;
const DICRANUM = /^dicranum(\/jsx-runtime|\/filters)?$/;
const DICRANUM_RENDERER = /^dicranum\/(server|hydrate)$/;
const DICRANUM_CSS = /^dicranum\/(shapes|themes)\/[a-z-]+\.css$/;
const UI = "packages/ui/src";
const UI_SITE = /^@bd\/ui\/(tokens|runtime|primitives|patterns)$/;
const UI_CLIENT = /^@bd\/ui\/(build|styles)$/;

const CARD_WASM = /^(@resvg\/resvg-wasm\/index_bg|satori\/yoga)\.wasm$/;
const CARD_FILES = ["apps/pipeline/fonts/*.ttf", "apps/web/public/icons/icon.svg"];

export const RULES: Rule[] = [
  { dir: "packages/contracts/src", allow: [/^zod$/], why: "contracts hold schemas only" },
  { dir: "packages/ports/src", allow: [], why: "ports are interfaces: no imports" },
  {
    dir: "packages/core/src",
    allow: [/^@bd\/contracts$/, /^@breakerdelta\/radar\/(?:topic|core|contracts)$/, /^bun:test$/],
    why: "core is pure: no IO",
  },
  {
    dir: "packages/zh-hant/src",
    allow: [/^opencc-js\/cn2t$/, /^bun:test$/],
    why: "the conversion is pure: OpenCC's dictionaries and nothing else",
  },
  {
    dir: "packages/static-site/src/core",
    allow: [/^@bd\/contracts$/, /^@bd\/ui\/runtime$/],
    why: "what the landing page and the docs site share: web standard APIs only (ADR 0026, ADR 0028)",
  },
  {
    dir: "packages/static-site/src/local",
    allow: [UI_CLIENT, /^bun:/, /^node:/],
    why: "serves and writes the client files on Bun (ADR 0018)",
  },
  {
    dir: "packages/judge/src",
    allow: [/^@bd\/contracts$/, /^bun:test$/],
    why: "judge talks HTTP only; no database, no tools",
  },
  {
    dir: "packages/queries/src",
    allow: [/^@bd\/(contracts|core|db)$/, PORTS, DRIZZLE, /^bun:test$/],
    why: "the query layer reads the content database through the port: no pages, no runtime APIs (ADR 0018, 0024)",
  },
  {
    dir: "packages/fixtures/src",
    allow: [/^@bd\/contracts$/, /^bun:test$/],
    data: ["packages/fixtures/sets/**/*.json"],
    why: "fixtures are data behind the read contracts: no database, no IO",
  },
  {
    dir: "packages/db/src",
    allow: [/^@bd\/contracts$/, PORTS, DRIZZLE, /^bun:(test|sqlite)$/, /^node:/],
    why: "db holds schema and queries, on the Database port",
  },
  {
    dir: "packages/db/src/bun",
    allow: [PORTS, /^bun:(test|sqlite)$/, /^node:/],
    why: "the bun:sqlite adapter: the port, SQLite and files only (ADR 0021)",
  },
  {
    dir: "packages/db/src/d1",
    allow: [PORTS],
    why: "the D1 adapter: the port only, no Bun APIs (ADR 0021)",
  },
  {
    dir: "packages/private-db/src",
    allow: [/^@bd\/contracts$/, DRIZZLE, /^bun:test$/],
    why: "the private schema is subscriber data only; it knows nothing of the content database",
  },
  {
    dir: `${UI}/tokens`,
    allow: [/^bun:test$/],
    data: ["design/system/tokens.json"],
    onlyListedData: true,
    why: "tokens hold values only: no JSX, no DOM, no runtime API (ADR 0020)",
  },
  {
    dir: `${UI}/runtime`,
    allow: [DICRANUM, DICRANUM_RENDERER, /^bun:test$/],
    reach: [`${UI}/tokens`],
    why: "the runtime renders documents and islands on tokens (ADR 0020)",
  },
  {
    dir: `${UI}/primitives`,
    allow: [DICRANUM, /^bun:test$/],
    reach: [`${UI}/tokens`, `${UI}/runtime`],
    testsReach: [`${UI}/testing`],
    why: "primitives build on tokens and the runtime only (ADR 0020)",
  },
  {
    dir: `${UI}/patterns`,
    allow: [DICRANUM, /^@bd\/contracts$/, /^bun:test$/],
    reach: [`${UI}/tokens`, `${UI}/runtime`, `${UI}/primitives`],
    testsReach: [`${UI}/testing`],
    why: "patterns build on the layers before them and contract types (ADR 0020)",
  },
  {
    dir: `${UI}/testing`,
    allow: [DICRANUM, /^happy-dom$/],
    reach: [`${UI}/runtime`],
    why: "what the components' own tests share: a document, and HTML without its marks (ADR 0046)",
  },
  {
    dir: `${UI}/styles`,
    allow: [DICRANUM_CSS, /^bun:test$/],
    reach: [`${UI}/tokens`],
    data: [`${UI}/primitives/**/*.css`, `${UI}/patterns/**/*.css`],
    why: "styles join the tokens and the components' .css files (ADR 0020)",
  },
  {
    dir: `${UI}/build`,
    allow: [/^bun(:.+)?$/, /^node:/],
    reach: [`${UI}/tokens`, `${UI}/runtime`, `${UI}/primitives`, `${UI}/patterns`, `${UI}/styles`],
    why: "the build bundles the client files with Bun (ADR 0020)",
  },
  {
    dir: "packages/mail/src",
    allow: [/^react(\/jsx-runtime)?$/, /^@react-email\/render$/, /^@bd\/ui\/tokens$/, /^bun:test$/],
    why: "emails are React with literal token values; React never reaches a browser (ADR 0020)",
  },
  {
    dir: "apps/pipeline/src/cards",
    allow: [
      /^@bd\/contracts$/,
      /^@bd\/ui\/tokens$/,
      PORTS,
      /^satori\/standalone$/,
      /^@resvg\/resvg-wasm$/,
      /^uqr$/,
      /^bun:test$/,
    ],
    why: "share cards are drawn from contract data and tokens: no database, no model (ADR 0022)",
  },
  {
    dir: "apps/pipeline/src/core",
    allow: [/^@bd\/(contracts|core|db|judge|mail|queries|zh-hant)$/, PORTS, DRIZZLE, /^bun:test$/],
    allowUnder: [
      { dir: "apps/pipeline/src/core/subscribe", allow: [/^@bd\/private-db$/] },
      { dir: "apps/pipeline/src/core/mail", allow: [/^@bd\/private-db$/] },
    ],
    reach: ["apps/pipeline/src/sources"],
    why: "the pipeline core depends on ports only (ADR 0018)",
  },
  {
    dir: "apps/pipeline/src/sources",
    allow: [/^@bd\/(contracts|core)$/, PORTS, /^fast-xml-parser$/, /^bun:test$/],
    why: "source adapters use standard fetch and one XML parser only (ADR 0018)",
  },
  {
    dir: "apps/pipeline/src/cloudflare",
    allow: [
      /^@bd\/(contracts|core|db|judge|mail)$/,
      DB_D1,
      PORTS,
      DRIZZLE,
      /^cloudflare:/,
      CARD_WASM,
      /^bun:test$/,
    ],
    reach: ["apps/pipeline/src/core", "apps/pipeline/src/cards"],
    data: CARD_FILES,
    why: "the Cloudflare adapter maps bindings onto ports; no Bun APIs (ADR 0018)",
  },
  {
    dir: "apps/pipeline/src/local",
    allow: [/^@bd\/(contracts|core|db)$/, DB_BUN, PORTS, CARD_WASM, /^bun:/, /^node:/],
    reach: ["apps/pipeline/src/core", "apps/pipeline/src/cards"],
    data: [
      "packages/db/migrations/*.sql",
      "packages/private-db/migrations/*.sql",
      "apps/pipeline/src/sources/fixtures/*",
      ...CARD_FILES,
    ],
    why: "the local adapter runs on Bun, never on Cloudflare APIs (ADR 0018)",
  },
  {
    dir: "apps/web/src/select.ts",
    allow: [/^@bd\/(contracts|fixtures|queries)$/, PORTS],
    reach: ["apps/web/src/core"],
    why: "the query-layer choice is shared by both adapters: no runtime APIs (ADR 0018)",
  },
  {
    dir: "apps/web/src/local",
    allow: [/^@bd\/(contracts|fixtures)$/, DB_BUN, UI_SITE, UI_CLIENT, PORTS, /^bun:/, /^node:/],
    reach: ["apps/web/src/core", "apps/web/src/select.ts"],
    data: [
      "apps/web/public/fonts/*.woff2",
      "apps/web/public/fonts/noto/*.woff2",
      "apps/web/public/icons/*",
    ],
    why: "the local site adapter runs on Bun, never on Cloudflare APIs (ADR 0018)",
  },
  {
    dir: "apps/local",
    allow: [/^@bd\/(pipeline|web)\/local$/, /^@bd\/judge$/, /^bun:/, /^node:/],
    why: "local mode starts the local adapters only: no wrangler, no Cloudflare (ADR 0018); the job runner answers with the judge's tool-less chain over the bridge (ADR 0025)",
  },
  {
    dir: "apps/web/src/core",
    allow: [/^@bd\/contracts$/, UI_SITE, DICRANUM, PORTS, /^bun:test$/],
    why: "the site core reads through the read contracts only (ADR 0018)",
  },
  {
    dir: "apps/web/src/cloudflare",
    allow: [/^@bd\/(contracts|db|fixtures)$/, DB_D1, UI_SITE, PORTS, /^cloudflare:/, /^bun:test$/],
    reach: ["apps/web/src/core", "apps/web/src/select.ts"],
    why: "the Cloudflare site adapter serves the site core: no client build (ADR 0020)",
  },
  {
    dir: "apps/web/src",
    allow: [
      /^@bd\/(contracts|core|db|fixtures|queries)$/,
      DB_BUN,
      DB_D1,
      DRIZZLE,
      UI_SITE,
      UI_CLIENT,
      DICRANUM,
      PORTS,
      /^cloudflare:/,
      /^bun:test$/,
    ],
    allowUnder: [{ dir: "apps/web/src/local", allow: [/^bun:/, /^node:/] }],
    reach: ["apps/web/src/core", "apps/web/src/select.ts"],
    why: "web is read-only: no judge, no pipeline code",
  },
  {
    dir: "apps/landing/src/core",
    allow: [/^@bd\/static-site$/, /^@bd\/contracts$/, /^zod$/, UI_SITE, DICRANUM, /^bun:test$/],
    why: "the landing core reads the beat's public API only: no database, no other app (ADR 0026)",
  },
  {
    dir: "apps/landing/src/local",
    allow: [
      /^@bd\/static-site(\/local)?$/,
      /^@bd\/contracts$/,
      UI_SITE,
      UI_CLIENT,
      /^bun:/,
      /^node:/,
    ],
    reach: ["apps/landing/src/core"],
    why: "the local landing adapter runs on Bun, never on Cloudflare APIs (ADR 0018, ADR 0026)",
  },
  {
    dir: "apps/landing/src/cloudflare",
    allow: [/^@bd\/static-site$/, /^@bd\/contracts$/, UI_SITE, /^cloudflare:/, /^bun:test$/],
    reach: ["apps/landing/src/core"],
    why: "the Cloudflare landing adapter serves the core; its files are static assets (ADR 0026)",
  },
  {
    dir: "apps/docs/src/core",
    allow: [/^@bd\/static-site$/, /^@bd\/contracts$/, UI_SITE, DICRANUM, /^bun:test$/],
    why: "the docs core renders its pages from data: no database, no other app (ADR 0028)",
  },
  {
    dir: "apps/docs/src/local",
    allow: [/^@bd\/static-site(\/local)?$/, UI_SITE, UI_CLIENT, /^bun:/, /^node:/],
    reach: ["apps/docs/src/core"],
    why: "the local docs adapter runs on Bun, never on Cloudflare APIs (ADR 0018, ADR 0028)",
  },
  {
    dir: "apps/docs/src/cloudflare",
    allow: [/^@bd\/static-site$/, UI_SITE, /^cloudflare:/, /^bun:test$/],
    reach: ["apps/docs/src/core"],
    why: "the Cloudflare docs adapter serves the core; its files are static assets (ADR 0028)",
  },
];

const TPL = String.raw`(?:[^\x60$]|\$(?!\{))`;

const IMPORT = new RegExp(
  [
    String.raw`(?:import|export)\s+(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]`,
    String.raw`(?:^|[^\w$.])(?:import|require)\(\s*(?:['"]([^'"]+)['"]|\x60(${TPL}+)\x60)\s*[,)]`,
    String.raw`import\.meta\.require\(\s*(?:['"]([^'"]+)['"]|\x60(${TPL}+)\x60)`,
  ].join("|"),
  "gm",
);

const specOf = (m: RegExpMatchArray) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];

function files(dir: string): string[] {
  let out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === "node_modules") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) out = out.concat(files(path));
    else if (CODE.test(name)) out.push(path);
  }
  return out;
}

export function violations(root: string, rules: Rule[] = RULES): string[] {
  const found: string[] = [];
  for (const rule of rules) {
    const target = join(root, rule.dir);
    if (!existsSync(target)) continue;
    const list = statSync(target).isDirectory() ? files(target) : [target];
    for (const file of list) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(IMPORT)) {
        const spec = specOf(match);
        if (!spec || spec.startsWith(".")) continue;
        const path = relative(root, file);
        const under = (rule.allowUnder ?? []).some(
          (u) => path.startsWith(`${u.dir}/`) && u.allow.some((re) => re.test(spec)),
        );
        if (!under && !rule.allow.some((re) => re.test(spec))) {
          found.push(`${relative(root, file)} imports "${spec}" (${rule.why})`);
        }
      }
    }
  }
  return found;
}

const CODE = /\.[cm]?tsx?$/;

const TS = new Bun.Transpiler({ loader: "ts" });
const TSX = new Bun.Transpiler({ loader: "tsx" });

const KEPT = new RegExp(
  [
    String.raw`(?:^|[;\s])(?:import|export)\s*\{\s*type\s[^}]*\}\s*from\s*['"](\.[^'"]*)['"]`,
    String.raw`import\.meta\.require\(\s*(?:['"](\.[^'"]*)['"]|\x60(\.${TPL}*)\x60)`,
  ].join("|"),
  "gm",
);

function relativeImports(file: string): { spec: string; target: string }[] {
  const source = readFileSync(file, "utf8");
  const parser = /\.tsx$/.test(file) ? TSX : TS;
  const code = source.replace(/^#!.*/, (line) => " ".repeat(line.length));
  const specs = new Set(parser.scanImports(code).map((i) => i.path));
  for (const m of source.matchAll(KEPT)) specs.add((m[1] ?? m[2] ?? m[3]) as string);
  const out: { spec: string; target: string }[] = [];
  for (const spec of specs) {
    if (!spec.startsWith(".")) continue;
    let target: string;
    try {
      target = Bun.resolveSync(spec, dirname(file));
    } catch {
      target = resolve(dirname(file), spec);
    }
    out.push({ spec, target: existsSync(target) ? realpathSync(target) : target });
  }
  return out;
}

export function uncovered(root: string, rules: Rule[] = RULES): string[] {
  const found: string[] = [];
  for (const group of ["packages", "apps"]) {
    if (!existsSync(join(root, group))) continue;
    for (const name of readdirSync(join(root, group))) {
      const src = join(root, group, name, "src");
      if (!existsSync(src) || !statSync(src).isDirectory()) continue;
      for (const file of files(src)) {
        const path = relative(root, file);
        if (!areaOf(path, rules)) {
          const fix = "add a rule for it or move it under one (#210)";
          found.push(`${path} is under no check-deps rule: ${fix}`);
        }
      }
    }
  }
  return found;
}

function runtimeImports(file: string): string[] {
  try {
    return relativeImports(file).map((i) => i.target);
  } catch {
    return [];
  }
}

const DATA = /\.(?!(?:[cm]?[jt]sx?)$)[A-Za-z0-9]+$/;

function areaOf(path: string, rules: Rule[]): Rule | undefined {
  return rules
    .filter((r) => path === r.dir || path.startsWith(`${r.dir}/`))
    .sort((a, b) => b.dir.length - a.dir.length)[0];
}

function allowedData(rule: Rule, path: string, rules: Rule[]): boolean {
  const area = areaOf(path, rules);
  const reached = area !== undefined && (area === rule || rule.reach?.includes(area.dir));
  if (reached && !rule.onlyListedData) return true;
  return (rule.data ?? []).some((glob) => new Bun.Glob(glob).match(path));
}

function packageOf(path: string): string | undefined {
  const [group, name] = path.split("/");
  return (group === "packages" || group === "apps") && name ? `${group}/${name}` : undefined;
}

export function relativeViolations(root: string, rules: Rule[] = RULES): string[] {
  const found: string[] = [];
  const real = realpathSync(root);
  for (const rule of rules) {
    const dir = join(root, rule.dir);
    if (!existsSync(dir)) continue;
    const list = statSync(dir).isDirectory() ? files(dir) : [dir];
    for (const file of list) {
      const from = relative(root, file);
      if (areaOf(from, rules) !== rule) continue;
      let imports: { spec: string; target: string }[];
      try {
        imports = relativeImports(file);
      } catch (error) {
        const why = error instanceof Error ? error.message : String(error);
        found.push(`${from} could not be parsed: ${why}`);
        continue;
      }
      for (const { spec, target } of imports) {
        const to = existsSync(target) ? relative(real, target) : relative(root, target);
        const pkg = packageOf(to);
        const head = `${from} imports "${spec}"`;
        if (DATA.test(spec) && !CODE.test(target)) {
          if (allowedData(rule, to, rules)) continue;
          const fix = "list it in the rule's data (#269)";
          found.push(
            `${head}, a data file outside the areas ${rule.dir} reaches that it does not list: ${fix}`,
          );
          continue;
        }
        if (pkg !== packageOf(from)) {
          const fix = "import it by its package name so its rule applies (#209)";
          found.push(`${head}, code in ${pkg ?? to}: ${fix}`);
          continue;
        }
        const area = areaOf(to, rules);
        if (!area) {
          const fix = "nothing checks what it imports; move it into a ruled area (#210)";
          found.push(`${head}, which no check-deps rule covers, so ${fix}`);
          continue;
        }
        if (area === rule || rule.reach?.includes(area.dir)) continue;
        if (/\.test\.tsx?$/.test(from) && rule.testsReach?.includes(area.dir)) continue;
        const may = rule.reach?.length ? `only ${rule.reach.join(", ")}` : "none";
        const limit = `${rule.dir} may reach ${may} by relative path`;
        found.push(`${head}, which is in ${area.dir}; ${limit} (${rule.why})`);
      }
    }
  }
  return found;
}

export function selfImports(root: string): string[] {
  const found: string[] = [];
  for (const group of ["packages", "apps"]) {
    let names: string[];
    try {
      names = readdirSync(join(root, group));
    } catch {
      continue;
    }
    for (const name of names) {
      let entry = join(root, group, name, "src", "index.ts");
      let list: string[];
      try {
        list = files(dirname(entry)).map((f) => realpathSync(f));
        if (existsSync(entry)) entry = realpathSync(entry);
      } catch {
        continue;
      }
      const reached = new Set<string>();
      const queue = [entry];
      while (queue.length > 0) {
        const next = queue.pop() as string;
        if (reached.has(next) || !list.includes(next)) continue;
        reached.add(next);
        queue.push(...runtimeImports(next));
      }
      for (const file of list) {
        if (file === entry || !reached.has(file)) continue;
        if (runtimeImports(file).includes(entry)) {
          const at = relative(realpathSync(root), file);
          found.push(`${at} and its package entry import each other (lesson L1)`);
        }
      }
    }
  }
  return found;
}

const FIELDS = ["dependencies", "devDependencies", "peerDependencies", "optionalDependencies"];

function manifests(root: string): string[] {
  const paths = [join(root, "package.json")];
  for (const group of ["packages", "apps"]) {
    if (!existsSync(join(root, group))) continue;
    for (const name of readdirSync(join(root, group))) {
      paths.push(join(root, group, name, "package.json"));
    }
  }
  return paths;
}

function dependencies(root: string): [string, string, string][] {
  const found: [string, string, string][] = [];
  for (const path of manifests(root)) {
    let manifest: Record<string, unknown>;
    try {
      manifest = JSON.parse(readFileSync(path, "utf8"));
    } catch {
      continue;
    }
    for (const field of FIELDS) {
      const deps = (manifest[field] ?? {}) as Record<string, string>;
      for (const [dep, spec] of Object.entries(deps)) found.push([path, dep, spec]);
    }
  }
  return found;
}

export function unpinned(root: string): string[] {
  return dependencies(root)
    .filter(([, , spec]) => spec === "latest" || spec === "*" || spec.trim() === "")
    .map(
      ([path, dep, spec]) =>
        `${relative(root, path)}: ${dep} is "${spec}"; name a version range (#3)`,
    );
}

const BABEL = /^(?:@babel\/|babel$|babel-)/;

function packageName(spec: string): string {
  const bare = spec.startsWith("npm:") ? spec.slice(4) : spec;
  const at = bare.indexOf("@", 1);
  return at === -1 ? bare : bare.slice(0, at);
}

export function babel(root: string): string[] {
  const found = dependencies(root)
    .filter(
      ([, dep, spec]) =>
        BABEL.test(dep) || (spec.startsWith("npm:") && BABEL.test(packageName(spec))),
    )
    .map(([path, dep]) => `${relative(root, path)}: ${dep} is Babel-family tooling (#302)`);
  const lock = join(root, "bun.lock");
  if (existsSync(lock)) {
    const names = new Set<string>();
    for (const m of readFileSync(lock, "utf8").matchAll(/^\s*"([^"]+)": \["([^"]+)"/gm)) {
      const key = m[1] ?? "";
      const name = packageName(m[2] ?? "");
      if (BABEL.test(name)) names.add(name === key ? name : `${name} (as ${key})`);
    }
    for (const name of names) found.push(`bun.lock: ${name} is Babel-family tooling (#302)`);
  }
  return found;
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..");
  const found = [
    ...violations(root),
    ...relativeViolations(root),
    ...uncovered(root),
    ...selfImports(root),
    ...unpinned(root),
    ...babel(root),
  ];
  if (found.length > 0) {
    console.error(`check-deps found:\n${found.map((v) => `  - ${v}`).join("\n")}`);
    process.exit(1);
  }
  console.log("dependency directions ok");
}
