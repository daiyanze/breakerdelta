import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { convertV4MiniflareOptions, Miniflare, Response as MiniflareResponse } from "miniflare";
import { r2Blobs } from "../apps/pipeline/src/cloudflare/r2.ts";
import { confirmEmail } from "../apps/pipeline/src/core/mail.ts";
import { localShareCards } from "../apps/pipeline/src/local/cards.ts";
import { handle } from "../apps/web/src/select.ts";
import { queryChecks } from "../apps/web/test/checks.ts";
import { d1Database } from "../packages/db/src/d1/index.ts";
import { blobsChecks, databaseChecks } from "../packages/ports/src/conformance.ts";

const root = join(import.meta.dir, "..");
const outDir = resolve(process.argv[2] ?? join(root, ".wrangler-dist", "pipeline"));
const script = readdirSync(outDir).find((f) => f.endsWith(".js"));
if (!script) throw new Error(`no built worker in ${outDir}`);

const failures: string[] = [];
function record(name: string, ok: boolean, note = "") {
  console.log(`[cloudflare] ${ok ? "PASS" : "FAIL"} ${name}${note ? `: ${note}` : ""}`);
  if (!ok) failures.push(name);
}

function statements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

let conformance: Miniflare | null = null;
let next = 0;
const d1Checks = databaseChecks(async () => {
  if (!conformance) throw new Error("miniflare not started");
  return d1Database(await conformance.getD1Database(`C${next++}`));
});
let nextBucket = 0;
const r2Checks = blobsChecks(async () => {
  if (!conformance) throw new Error("miniflare not started");
  const bucket = await conformance.getR2Bucket(`B${nextBucket++}`);
  return r2Blobs(bucket as unknown as R2Bucket);
});
conformance = new Miniflare(
  convertV4MiniflareOptions({
    modules: true,
    script: "export default { fetch() { return new Response('ok'); } };",
    compatibilityDate: "2026-11-01",
    d1Databases: d1Checks.map((_, i) => `C${i}`),
    r2Buckets: r2Checks.map((_, i) => `B${i}`),
  }),
);
for (const [label, checks] of [
  ["D1", d1Checks],
  ["R2", r2Checks],
] as const) {
  for (const check of checks) {
    try {
      await check.run();
      record(`${label}: ${check.name}`, true);
    } catch (err) {
      record(`${label}: ${check.name}`, false, err instanceof Error ? err.message : String(err));
    }
  }
}
await conformance.dispose();

async function migrateD1(db: Pick<D1Database, "prepare">, pkg = "db") {
  const migrations = join(root, "packages", pkg, "migrations");
  const files = readdirSync(migrations).filter((f) => f.endsWith(".sql"));
  for (const file of files.sort()) {
    for (const sql of statements(readFileSync(join(migrations, file), "utf8"))) {
      await db.prepare(sql).run();
    }
  }
}

interface ServiceConfig {
  binding: string;
  service: string;
  entrypoint?: string;
}
interface Bindings {
  d1_databases?: { binding: string; database_id?: string }[];
  r2_buckets?: { binding: string }[];
  services?: ServiceConfig[];
  vars?: Record<string, string>;
}
interface WranglerConfig extends Bindings {
  name: string;
  compatibility_date: string;
  previews?: Bindings;
}
const readConfig = (app: string) =>
  JSON.parse(
    readFileSync(join(root, "apps", app, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""),
  ) as WranglerConfig;
const config = readConfig("pipeline");
const webConfig = readConfig("web");
const webDir = resolve(process.argv[3] ?? join(outDir, "..", "web"));
const webScript = readdirSync(webDir).find((f) => f.endsWith(".js"));
if (!webScript) throw new Error(`no built bd-web worker in ${webDir}`);

const d1Of = (bindings: Bindings) =>
  Object.fromEntries(
    (bindings.d1_databases ?? []).map((d) => [d.binding, d.database_id ?? d.binding]),
  );

const MODULE_TYPES = { wasm: "CompiledWasm", ttf: "Data", svg: "Text" } as const;
const modules = [
  { type: "ESModule" as const, path: join(outDir, script) },
  ...readdirSync(outDir).flatMap((file) => {
    const type = MODULE_TYPES[file.split(".").at(-1) as keyof typeof MODULE_TYPES];
    return type === undefined ? [] : [{ type, path: join(outDir, file) }];
  }),
];

async function smoke(label: string, bindings: Bindings) {
  const services = bindings.services ?? [];
  const pipelineWorker = {
    name: config.name,
    modules,
    modulesRoot: outDir,
    compatibilityDate: config.compatibility_date,
    d1Databases: d1Of(bindings),
    r2Buckets: (bindings.r2_buckets ?? []).map((r) => r.binding),
    bindings: { ...bindings.vars, PROBE_TOKEN: "smoke" },
    serviceBindings: Object.fromEntries(
      services.map((s) => [
        s.binding,
        { name: s.service, ...(s.entrypoint ? { entrypoint: s.entrypoint } : {}) },
      ]),
    ),
    outboundService: () => new MiniflareResponse("no network in the smoke test", { status: 404 }),
  };
  const webWorker = {
    name: webConfig.name,
    modules: true,
    modulesRoot: webDir,
    scriptPath: join(webDir, webScript as string),
    compatibilityDate: webConfig.compatibility_date,
    d1Databases: d1Of(webConfig),
  };
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      workers: services.length > 0 ? [pipelineWorker, webWorker] : [pipelineWorker],
    }),
  );
  try {
    const db = await mf.getD1Database("DB", config.name);
    await migrateD1(db);
    if ("PRIVATE_DB" in d1Of(bindings)) {
      await migrateD1(await mf.getD1Database("PRIVATE_DB", config.name), "private-db");
    }

    const worker = await mf.getWorker(config.name);
    type Health = { lastRun: { slot: string; status: string } | null };
    async function health(): Promise<Health> {
      const res = await worker.fetch("http://bd.test/health");
      return (await res.json()) as Health;
    }

    record(`${label}: the Worker serves /health`, (await health()).lastRun === null);

    const first = await worker.scheduled({ cron: "*/15 * * * *" });
    const afterFirst = await health();
    record(
      `${label}: the cron handler runs the step runner`,
      first.outcome === "ok" && afterFirst.lastRun?.status === "done",
      JSON.stringify({ outcome: first.outcome, lastRun: afterFirst.lastRun }),
    );

    const steps = await db
      .prepare("SELECT step, status, output FROM run_steps ORDER BY finished_at, step")
      .all<{ step: string; status: string; output: string | null }>();
    const names = steps.results.map((r) => r.step);
    record(
      `${label}: every step ran and finished, publish and retention included`,
      ["scan", "compute", "publish", "retention"].every((n) => names.includes(n)) &&
        steps.results.every((r) => r.status === "done"),
      JSON.stringify(steps.results.map((r) => `${r.step}:${r.status}`)),
    );
    const publish = steps.results.find((r) => r.step === "publish");
    record(
      `${label}: publish ${services.length > 0 ? "reached bd-web over RPC" : "purged nothing, no SITE"}`,
      publish?.status === "done" && publish.output === '{"topics":0,"purged":0}',
      publish ? `${publish.status} ${publish.output}` : "no publish row",
    );

    const snapshot = async () => {
      const runRows = await db.prepare("SELECT * FROM runs").all();
      const stepRows = await db.prepare("SELECT * FROM run_steps").all();
      return JSON.stringify([runRows.results, stepRows.results]);
    };
    const before = await snapshot();
    await worker.scheduled({ cron: "*/15 * * * *" });
    const tick = await worker.fetch("http://bd.test/__tick", {
      headers: { authorization: "Bearer smoke" },
    });
    const second = (await tick.json()) as { started: boolean; reason?: string };
    const unchanged = (await snapshot()) === before;
    const note = `tick ${JSON.stringify(second)}, runs and run_steps unchanged: ${unchanged}`;
    record(`${label}: a slot runs once`, second.started === false && unchanged, note);

    if (services.length > 0) {
      const web = await mf.getWorker(webConfig.name);
      const page = await web.fetch("http://bd.test/", { headers: { "accept-language": "en" } });
      const body = await page.text();
      const name = "Smoke Test Gazette";
      await db
        .prepare("INSERT OR REPLACE INTO settings (id, json, updated_at) VALUES (1, ?, 0)")
        .bind(JSON.stringify({ siteName: name }))
        .run();
      const titled = await (await web.fetch("http://bd.test/")).text();
      record(
        "bd-web: the front page is from the database",
        page.status === 200 &&
          !body.includes('id="band-scaffold"') &&
          !body.includes("Fixture data.") &&
          titled.includes(`<title>${name}`),
        `${page.status}, placeholder ${body.includes('id="band-scaffold"')}, name ${titled.includes(name)}`,
      );
    }
  } catch (err) {
    record(
      `${label}: smoke test ran to the end`,
      false,
      err instanceof Error ? err.message : String(err),
    );
  } finally {
    await mf.dispose();
  }
}

await smoke("deployed", config);
await smoke("preview", config.previews ?? {});

async function queryLayer() {
  const binding = (i: number) => `Q${i}`;
  let opened = 0;
  let mf: Miniflare | null = null;
  const checks = queryChecks(async () => {
    if (!mf) throw new Error("miniflare not started");
    const d1 = await mf.getD1Database(binding(opened++));
    await migrateD1(d1);
    return d1Database(d1);
  });
  mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: "export default { fetch() { return new Response('ok'); } };",
      compatibilityDate: "2026-11-01",
      d1Databases: checks.map((_, i) => binding(i)),
    }),
  );
  try {
    for (const check of checks) {
      try {
        await check.run();
        record(`queries on D1: ${check.name}`, true);
      } catch (err) {
        const note = err instanceof Error ? err.message : String(err);
        record(`queries on D1: ${check.name}`, false, note);
      }
    }
  } finally {
    await mf.dispose();
  }
}
await queryLayer();

interface WebConfig {
  assets?: { directory: string };
}
async function webSmoke() {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      name: webConfig.name,
      modules: true,
      modulesRoot: webDir,
      scriptPath: join(webDir, webScript as string),
      compatibilityDate: webConfig.compatibility_date,
    }),
  );
  try {
    const res = await (await mf.getWorker(webConfig.name)).fetch("http://bd.test/");
    const body = await res.text();
    record(
      "bd-web: the front page answers 200 with its heading",
      res.status === 200 &&
        body.includes(
          '<h1 class="LandingNameplate-title"><a class="LandingNameplate-home" href="/" aria-label="Breaker Delta">',
        ),
      `${res.status}`,
    );
  } catch (err) {
    record(
      "bd-web: the front page renders",
      false,
      err instanceof Error ? err.message : String(err),
    );
  } finally {
    await mf.dispose();
  }
  const assets = (webConfig as WranglerConfig & WebConfig).assets?.directory;
  const css = assets ? join(root, "apps", "web", assets, "client", "ui.css") : null;
  const text = css && existsSync(css) ? readFileSync(css, "utf8") : null;
  record(
    "bd-web: client/ui.css is in the built assets",
    text?.includes("@layer tokens, base, dicranum, primitives, patterns;") === true,
    css ?? "no assets directory in wrangler.jsonc",
  );
}
await webSmoke();

async function cardsSmoke() {
  const binding = webConfig.services?.find((s) => s.binding === "CARDS");
  const worker = (bound: boolean) => ({
    name: webConfig.name,
    modules: true,
    modulesRoot: webDir,
    scriptPath: join(webDir, webScript as string),
    compatibilityDate: webConfig.compatibility_date,
    bindings: { READ_SOURCE: "fixtures" },
    ...(bound && binding
      ? {
          serviceBindings: {
            CARDS: {
              name: binding.service,
              ...(binding.entrypoint ? { entrypoint: binding.entrypoint } : {}),
            },
          },
        }
      : {}),
  });
  const pipelineWorker = {
    name: config.name,
    modules,
    modulesRoot: outDir,
    compatibilityDate: config.compatibility_date,
    r2Buckets: ["BLOBS"],
    outboundService: () => {
      throw new Error("a share card fetched something");
    },
  };
  const slug = "chipmaker-board-founder-ceo";
  const paths = ["en", "zh", "ja"].flatMap((lang) =>
    ["landscape", "tall"].map((o) => `/og/topic/${slug}/${lang}-${o}.png`),
  );
  const dir = mkdtempSync(join(tmpdir(), "cards-smoke-"));
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [worker(true), pipelineWorker] }));
  const preview = new Miniflare(convertV4MiniflareOptions({ workers: [worker(false)] }));
  try {
    const web = await mf.getWorker(webConfig.name);
    const local = localShareCards(dir);
    for (const path of paths) {
      const [a, b] = await Promise.all([0, 1].map(() => web.fetch(`http://bd.test${path}`)));
      const c = await web.fetch(`http://bd.test${path}`);
      const bodies = await Promise.all(
        [a, b, c].map(async (r) => Bun.hash(await r!.arrayBuffer())),
      );
      const here = await handle(
        new Request(`http://bd.test${path}`),
        { READ_SOURCE: "fixtures" },
        undefined,
        { cards: local, desk: null },
      );
      const expected = Bun.hash(await here.arrayBuffer());
      record(
        `bd-web: ${path} is the card local mode draws`,
        a?.status === 200 && here.status === 200 && bodies.every((h) => h === expected),
        `${a?.status} ${c.headers.get("content-type")}`,
      );
    }
    const bucket = await mf.getR2Bucket("BLOBS", config.name);
    const keys = (await bucket.list()).objects.map((o) => o.key);
    record(
      "bd-pipeline: one stored file per topic, language and orientation",
      JSON.stringify(keys.sort()) === JSON.stringify(paths.map((p) => p.slice(1)).sort()),
      keys.join(" "),
    );
    const open = await (await mf.getWorker(config.name)).fetch(`http://bd.test${paths[0]}`);
    record("bd-pipeline: its public URL has no card route", open.status === 404, `${open.status}`);
    const none = await (await preview.getWorker(webConfig.name)).fetch(`http://bd.test${paths[0]}`);
    record("bd-web preview: no CARDS, no card", none.status === 404, `${none.status}`);
  } catch (err) {
    record("share cards", false, err instanceof Error ? err.message : String(err));
  } finally {
    await mf.dispose();
    await preview.dispose();
    rmSync(dir, { recursive: true, force: true });
  }
}
await cardsSmoke();

async function mailSmoke() {
  const caller = {
    name: "mail-caller",
    modules: true,
    script: `export default {
      async fetch(request, env) {
        const input = await request.json();
        try {
          return Response.json(await env.MAIL.confirmEmail(input));
        } catch (err) {
          return new Response(String(err && err.message || err), { status: 500 });
        }
      },
    };`,
    compatibilityDate: config.compatibility_date,
    serviceBindings: { MAIL: { name: config.name, entrypoint: "MailEntrypoint" } },
  };
  const pipelineWorker = {
    name: config.name,
    modules,
    modulesRoot: outDir,
    compatibilityDate: config.compatibility_date,
    outboundService: () => {
      throw new Error("an email render fetched something");
    },
  };
  const mf = new Miniflare(convertV4MiniflareOptions({ workers: [caller, pipelineWorker] }));
  try {
    const worker = await mf.getWorker("mail-caller");
    for (const lang of ["en", "zh", "ja"] as const) {
      const input = {
        lang,
        siteName: "Breaker Delta",
        origin: "https://bd.test",
        href: "https://bd.test/subscribe/confirm?t=smoke",
        unsubscribeHref: "https://bd.test/subscribe/stop?t=smoke",
        hours: 48,
      };
      const res = await worker.fetch("http://mail.test/", {
        method: "POST",
        body: JSON.stringify(input),
      });
      if (res.status !== 200) {
        record(
          `bd-pipeline: the ${lang} confirm email renders in workerd`,
          false,
          await res.text(),
        );
        continue;
      }
      const got = (await res.json()) as { html: string; text: string };
      const want = await confirmEmail(input);
      record(
        `bd-pipeline: the ${lang} confirm email renders in workerd as in Bun`,
        got.html === want.html && got.text === want.text,
        `${got.html.length} bytes of HTML`,
      );
    }
  } catch (err) {
    record("confirm email template", false, err instanceof Error ? err.message : String(err));
  } finally {
    await mf.dispose();
  }

  const LIMIT = 6_000_000;
  const size = readdirSync(outDir)
    .filter((f) => /\.(js|wasm|ttf|svg)$/.test(f))
    .reduce((sum, f) => sum + Bun.gzipSync(readFileSync(join(outDir, f))).length, 0);
  record(`bd-pipeline: under ${LIMIT} bytes compressed`, size < LIMIT, `${size}`);
}
await mailSmoke();

const summary = failures.length === 0 ? "all checks passed" : `${failures.length} failed`;
console.log(`[cloudflare] ${summary}`);
process.exit(failures.length === 0 ? 0 : 1);
