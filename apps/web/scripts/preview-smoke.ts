import { type Browser, chromium } from "playwright-core";
import "../src/core/site.ts";
import { REPORTS_PATH } from "../src/core/pages/reports-path.ts";
import { SEARCH_PATH } from "../src/core/pages/search.tsx";
import { SOURCES_PATH } from "../src/core/pages/sources.tsx";

const FIXED = ["/", REPORTS_PATH, SEARCH_PATH, SOURCES_PATH];
const LINKED: { name: string; match: RegExp }[] = [{ name: "topic", match: /^\/topic\/[^/]+$/ }];

const base = process.argv[2];
if (base === undefined || !/^https?:\/\//.test(base)) {
  console.error("usage: bun apps/web/scripts/preview-smoke.ts <web URL>");
  process.exit(2);
}
const origin = new URL(base).origin;

async function launch(): Promise<Browser> {
  try {
    return await chromium.launch();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("Executable doesn't exist")) {
      throw new Error("no headless Chromium: run `bun run ui:browser` once, then try again");
    }
    throw error;
  }
}

const failures: string[] = [];
const browser = await launch();
const SETTLE = 15_000;
const links = new Set<string>();

async function visit(path: string): Promise<string[]> {
  const context = await browser.newContext();
  const page = await context.newPage();
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(`uncaught error: ${error.message}`));
  page.on("response", (res) => {
    const url = new URL(res.url());
    const kind = res.request().resourceType();
    if (url.origin === origin && kind !== "document" && res.status() >= 400) {
      problems.push(`${kind} ${url.pathname} answered ${res.status()}`);
    }
  });
  try {
    const res = await page.goto(origin + path, { waitUntil: "load", timeout: 30_000 });
    const status = res?.status() ?? 0;
    const landed = new URL(page.url());
    if (status !== 200) problems.push(`answered ${status}`);
    if (landed.origin !== origin) problems.push(`left the site for ${landed.origin}`);
    if (problems.length === 0 && (await page.locator("h1").count()) === 0) {
      problems.push("has no h1");
    }
    for (const href of await page
      .locator("a[href]")
      .evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href))) {
      const u = new URL(href);
      if (u.origin === origin) links.add(u.pathname);
    }
  } catch (error) {
    problems.push(error instanceof Error ? (error.message.split("\n")[0] ?? "") : String(error));
  } finally {
    await context.close();
  }
  return problems;
}

async function walk(path: string): Promise<void> {
  let problems = await visit(path);
  if (problems.length > 0) {
    console.log(`again ${path}: ${problems.join("; ")}`);
    await Bun.sleep(SETTLE);
    problems = await visit(path);
  }
  if (problems.length === 0) console.log(`ok   ${path}`);
  else {
    console.log(`FAIL ${path}: ${problems.join("; ")}`);
    failures.push(path);
  }
}

try {
  for (const path of FIXED) await walk(path);
  for (const { name, match } of LINKED) {
    const path = [...links].find((p) => match.test(p));
    if (path === undefined) {
      console.log(`FAIL no ${name} page is linked from the pages walked`);
      failures.push(name);
    } else await walk(path);
  }
} finally {
  await browser.close();
}

const walked = FIXED.length + LINKED.length;
if (failures.length > 0) {
  console.log(`smoke: ${failures.length} of ${walked} pages failed on ${origin}`);
  process.exit(1);
}
console.log(`smoke: ${walked} pages passed on ${origin}`);
