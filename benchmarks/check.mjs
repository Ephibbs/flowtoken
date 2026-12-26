// Limits for CI. Times are compared with react-markdown on the same machine, so a slow machine does not fail.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { here } from "./build.mjs";
const run = (file, env = {}) => execFileSync("node", [file], { cwd: here, stdio: "inherit", env: { ...process.env, ...env } });
run("size.mjs");
run("stream.mjs", { CHARS: 8000, RUNS: 1, ONLY: "react-markdown,next-code" });
const read = (f) => JSON.parse(fs.readFileSync(`${here}/results/${f}`)), size = read("size.json"), { rows } = read("stream-8000.json");
const late = rows["next-code"].lastMedian / rows["react-markdown"].lastMedian;
const checks = [
  [`main import ${size["flowtoken 2"].gzipKB} KB gzipped, at most 130`, size["flowtoken 2"].gzipKB <= 130],
  [`with code ${size["flowtoken 2 + code"].gzipKB} KB gzipped, at most 165`, size["flowtoken 2 + code"].gzipKB <= 165],
  [`last tokens take ${late.toFixed(2)} of react-markdown's time, at most 0.5`, late <= 0.5],
];
for (const [text, ok] of checks) console.log(ok ? "ok  " : "FAIL", text);
process.exit(checks.every(([, ok]) => ok) ? 0 : 1);
