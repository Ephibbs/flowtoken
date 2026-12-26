import { mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
/** Firefox on a Mac may not start without a home folder of its own. */
function home() {
  const dir = mkdtempSync(join(tmpdir(), "flowtoken-"));
  for (const d of ["Application Support", "Caches"]) mkdirSync(join(dir, "Library", d), { recursive: true });
  return { ...process.env, CFFIXED_USER_HOME: dir } as Record<string, string>;
}
describe.each([["Chrome", chromium], ["Safari", webkit], ["Firefox", firefox]] as const)("layout in %s", (_, type) => {
let browser: Browser, page: Page;
const run = (fn: string, ...args: unknown[]) => page.evaluate(([f, a]) => (window as any)[f as string](...(a as unknown[])), [fn, args] as const);
beforeAll(async () => {
  const js = (await build({ entryPoints: ["test/layout.page.tsx"], bundle: true, write: false, format: "esm", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0].text;
  browser = await type.launch(type === firefox && process.platform === "darwin" ? { env: home() } : {}); page = await browser.newPage();
  await page.setContent(`<!doctype html><style>${readFileSync("src/styles.css", "utf8")}</style>`);
  await page.addScriptTag({ content: js, type: "module" }); await page.waitForFunction("window.lineBreaks");
}, 30000);
afterAll(() => browser?.close());

it("breaks lines at the same places as plain text, for each animation", async () => {
  for (const name of await page.evaluate(() => (window as any).names as string[])) for (const sep of ["word", "char"]) {
    const r = await run("lineBreaks", name, sep);
    expect(r.spans, name).toBeGreaterThan(20);
    expect(r.streamed, `${name} by ${sep}`).toBe(r.plain);
  }
}, 60000);
it("does not start a finished animation again", async () => { for (const inline of [false, true]) expect(await run("starts", inline)).toEqual(["First", "words", "Second"]); });
it("animates a custom component once, and leaves its layout and its own animation alone", async () => {
  for (const name of ["fadeIn", "slideUp"]) {
    const r = await run("custom", name);
    expect(r.names).toEqual([`ft-${name}`, `ft-${name}`, "own"]); expect(r.starts).toBe(2);
    expect(r.streamed).toBe(r.plain); expect(r.plain).toMatch(/^10,\d+,300,/);
  }
});
it("puts the copy button on its code block, without Tailwind", async () => { expect(await run("copyButton")).toBe(true); });
it("respects reduced motion", async () => { expect(await run("running")).toBeGreaterThan(0); await page.emulateMedia({ reducedMotion: "reduce" }); expect(await run("running")).toBe(0); });
});
