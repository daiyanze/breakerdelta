import { appendFileSync, readdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const value = (flag: string) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : undefined;
};

const pidFile = value("--pid");
if (pidFile) writeFileSync(pidFile, String(process.pid));

const stdin = await new Response(Bun.stdin.stream()).text();

const logFile = value("--log");
if (logFile) {
  const line = {
    argv: args,
    cwd: process.cwd(),
    cwdEntries: readdirSync(process.cwd()).length,
    stdinLength: stdin.length,
  };
  appendFileSync(logFile, `${JSON.stringify(line)}\n`);
}

const sleep = value("--sleep");
if (sleep) await Bun.sleep(Number(sleep));

const exit = value("--exit");
if (exit) process.exit(Number(exit));

if (args.includes("--empty")) process.exit(0);
if (args.includes("--echo")) {
  process.stdout.write(stdin);
  process.exit(0);
}
const answers = [...stdin.matchAll(/ANSWER: (.*)$/gm)];
process.stdout.write(answers.at(-1)?.[1] ?? "");
