import { describe, expect, test } from "bun:test";
import { createFixtureReadQueries, FIXTURE_SET_NAMES } from "@bd/fixtures";
import { ICON_FILES } from "../core/icon.ts";
import { prefixOf } from "../core/languages.ts";
import { handle, type SiteVars } from "../select.ts";

async function render(path: string, vars: SiteVars): Promise<string> {
  const res = await handle(new Request(`http://site${path}`), vars);
  const location = res.headers.get("location");
  const to = location === null ? "" : ` -> ${location}`;
  const text = (await res.text())
    .replace(/(name="since" value=")\d+"/g, '$1<since>"')
    .replace(/(&quot;since&quot;:&quot;)\d+&quot;/g, "$1<since>&quot;")
    .replace(/© \d{4} Breaker Delta/g, "© <year> Breaker Delta");
  return `${res.status} ${res.headers.get("content-type")}${to}\n${text}`;
}

describe("rendered output", () => {
  test("the placeholder site", async () => {
    for (const path of ["/", "/record", "/echoes", "/health", "/nope"]) {
      expect(await render(path, {})).toMatchSnapshot(`placeholder ${path}`);
    }
  });

  for (const set of FIXTURE_SET_NAMES) {
    test(`the ${set} fixture set, in every language`, async () => {
      const vars = { READ_SOURCE: "fixtures", FIXTURE_SET: set };
      const { languages } = await createFixtureReadQueries(set).siteMeta();
      const paths = ["/", ...languages.map((l) => `/${prefixOf(l)}/`), "/nope"];
      paths.push("/record", ...languages.map((l) => `/${prefixOf(l)}/record`));
      paths.push("/echoes", ...languages.map((l) => `/${prefixOf(l)}/echoes`));
      paths.push("/tide", ...languages.map((l) => `/${prefixOf(l)}/tide`));
      paths.push("/waves", ...languages.map((l) => `/${prefixOf(l)}/waves`));
      for (const path of paths) {
        expect(await render(path, vars)).toMatchSnapshot(`${set} ${path}`);
      }
    });
  }

  test("an unknown fixture set", async () => {
    const vars = { READ_SOURCE: "fixtures", FIXTURE_SET: "nope" };
    expect(await render("/", vars)).toMatchSnapshot("unknown set");
  });

  test("every icon file", () => {
    for (const f of ICON_FILES) expect(f.source).toMatchSnapshot(f.file);
  });
});
