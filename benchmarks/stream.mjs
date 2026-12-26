import { chromium } from "playwright";
import fs from "node:fs";
import { bundle, here } from "./build.mjs";
const css = fs.readFileSync(here + "/node_modules/flowtoken/dist/styles.css", "utf8") + fs.readFileSync(here + "/../dist/styles.css", "utf8");
const js = (await bundle("page.jsx")).outputFiles[0].text;
const CHARS = +(process.env.CHARS || 6000), RUNS = +(process.env.RUNS || 3);
const names = (process.env.ONLY || "npm-diff,npm-word,npm-off,npm-inline-custom,react-markdown,streamdown,next,next-code,next-inline-custom").split(",");
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], q = (a, p) => [...a].sort((x, y) => x - y)[Math.floor(a.length * p)];
const browser = await chromium.launch();
const open = async () => { const page = await browser.newPage(); await page.setContent(`<style>${css}</style>`); await page.addScriptTag({ content: js, type: "module" }); await page.waitForFunction("window.stream"); const cdp = await page.context().newCDPSession(page); return { page, cdp }; };
const heap = async (cdp) => { await cdp.send("HeapProfiler.collectGarbage"); return (await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6; };
const out = { chars: CHARS, runs: RUNS, chrome: browser.version(), rows: {} };
for (const name of names) {
  const rs = [];
  for (let i = 0; i < RUNS; i++) {
    const { page, cdp } = await open(), h0 = await heap(cdp);
    const r = await page.evaluate(([n, c]) => window.stream(n, c), [name, CHARS]);
    rs.push({ ...r, heap: (await heap(cdp)) - h0 }); await page.close();
  }
  const perToken = rs[0].times.map((_, i) => med(rs.map((r) => r.times[i]))), tail = perToken.slice(-100);
  const { page, cdp } = await open(); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); // about a mid-range phone
  const gaps = await page.evaluate((n) => window.realtime(n, 6000, 4, 60), name); await page.close();
  out.rows[name] = { totalMs: med(rs.map((r) => r.times.reduce((a, b) => a + b))), totals: rs.map((r) => Math.round(r.times.reduce((a, b) => a + b))),
    lastMedian: med(tail), lastP95: q(tail, .95), nodes: med(rs.map((r) => r.nodes)), heapMB: med(rs.map((r) => r.heap)),
    slowCpuFps: gaps.length / (gaps.reduce((a, b) => a + b) / 1000), curve: Array.from({ length: 30 }, (_, k) => med(perToken.slice(k * perToken.length / 30 | 0, (k + 1) * perToken.length / 30 | 0))) };
  const { curve, ...show } = out.rows[name]; console.log(name, JSON.stringify(show));
}
await browser.close();
fs.writeFileSync(here + `/results/stream-${CHARS}.json`, JSON.stringify(out, null, 1));
