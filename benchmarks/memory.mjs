// A chat of ten streamed 1,500-token answers that all stay on the page. Each variant has its own browser, so its own process.
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { bundle, here } from "./build.mjs";
const css = fs.readFileSync(here + "/node_modules/flowtoken/dist/styles.css", "utf8") + fs.readFileSync(here + "/../dist/styles.css", "utf8");
const js = (await bundle("page.jsx")).outputFiles[0].text, MESSAGES = 10, CHARS = 6000;
const cases = { "npm-diff": {}, "npm-word": {}, "npm-diff, null when done": { name: "npm-diff", then: "npm-off" }, "react-markdown": {}, "streamdown": {}, "next": {}, "next-code": {} };
if (process.env.ONLY) for (const k of Object.keys(cases)) if (!process.env.ONLY.split(",").includes(k)) delete cases[k];
const run = async (label, { name = label, then }) => {
  const browser = await chromium.launch(), page = await browser.newPage(), cdp = await page.context().newCDPSession(page), root = await browser.newBrowserCDPSession();
  await page.setContent(`<style>${css}</style>`); await page.addScriptTag({ content: js, type: "module" }); await page.waitForFunction("window.stream");
  const pids = (await root.send("SystemInfo.getProcessInfo")).processInfo.filter((p) => p.type === "renderer").map((p) => p.id);
  const read = async () => {
    for (let i = 0; i < 3; i++) { await cdp.send("HeapProfiler.collectGarbage"); await page.waitForTimeout(300); }
    const rss = pids.reduce((a, p) => a + +execFileSync("ps", ["-o", "rss=", "-p", String(p)]).toString() / 1024, 0);
    return { heap: (await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6, rss, nodes: (await cdp.send("Memory.getDOMCounters")).nodes };
  };
  const a = await read(); let churn;
  for (let i = 0; i < MESSAGES; i++) {
    if (i === 0) await cdp.send("HeapProfiler.startSampling", { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await page.evaluate(([n, c]) => window.stream(n, c), [name, CHARS]);
    if (then) await page.evaluate(([n, c]) => window.finish(n, c), [then, CHARS]);
    if (i === 0) { const sum = (n) => n.selfSize + n.children.reduce((s, c) => s + sum(c), 0); churn = sum((await cdp.send("HeapProfiler.stopSampling")).profile.head) / 1e6; }
  }
  const b = await read(); await browser.close();
  return { heapMB: +(b.heap - a.heap).toFixed(1), processMB: Math.round(b.rss - a.rss), domNodes: b.nodes - a.nodes, allocatedPerAnswerMB: Math.round(churn) };
};
const reps = await Promise.all([0, 1, 2].map(async (r) => { await new Promise((ok) => setTimeout(ok, r * 1500)); const o = {}; for (const [k, c] of Object.entries(cases)) o[k] = await run(k, c); return o; }));
const med = (a) => a.sort((x, y) => x - y)[1], out = {};
for (const k of Object.keys(cases)) { out[k] = {}; for (const f of Object.keys(reps[0][k])) { const v = reps.map((r) => r[k][f]); out[k][f] = med([...v]); out[k][f + "Runs"] = v; } console.log(k, JSON.stringify(out[k])); }
fs.writeFileSync(here + "/results/memory.json", JSON.stringify(out, null, 1));
