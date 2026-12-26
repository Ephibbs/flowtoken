import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, expect, it } from "vitest";
let browser: Browser, page: Page;
const run = (fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any)[f as string](...(a as unknown[])), [fn, args] as const);
beforeAll(async () => {
  const js = (await build({ entryPoints: ["test/layout.page.tsx"], bundle: true, write: false, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0].text;
  browser = await chromium.launch(); page = await browser.newPage();
  await page.setContent(`<!doctype html><style>${readFileSync("src/styles.css", "utf8")}</style>`);
  await page.addScriptTag({ content: js, type: "module" }); await page.waitForFunction("window.lineBreaks");
}, 30000);
afterAll(() => browser.close());

it("breaks lines at the same places as plain text, for each animation", async () => {
  for (const name of await page.evaluate(() => (window as any).names as string[])) for (const sep of ["word", "char"]) {
    const r = await run("lineBreaks", name, sep);
    expect(r.spans, name).toBeGreaterThan(20);
    expect(r.streamed, `${name} by ${sep}`).toBe(r.plain);
  }
}, 60000);
it("does not start a finished animation again", async () => { expect(await run("restarts", false)).toBe(0); expect(await run("restarts", true)).toBe(0); });
it("puts the copy button on its code block, without Tailwind", async () => { expect(await run("copyButton")).toBe(true); });
it("respects reduced motion", async () => { expect(await run("running")).toBeGreaterThan(0); await page.emulateMedia({ reducedMotion: "reduce" }); expect(await run("running")).toBe(0); });
