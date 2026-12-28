import { expect, test } from "bun:test";

// Loading preact/compat moves `class` behind the other attributes of every element, in all of the server's HTML.
test("dicra/preact leaves the HTML of the other elements as it is (ADR 0046)", async () => {
  const run = Bun.spawn(
    [
      process.execPath,
      "-e",
      `import "dicra/preact"; import { h } from "preact"; console.log(Object.keys(h("a", { class: "x", href: "/" }).props).join());`,
    ],
    { cwd: import.meta.dir, stderr: "pipe" },
  );
  expect(await new Response(run.stdout).text()).toBe("class,href\n");
});
