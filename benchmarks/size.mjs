import { gzipSync } from "node:zlib";
import fs from "node:fs";
import { bundle, here } from "./build.mjs";
const cases = {
  "flowtoken 1.0.40": 'export { AnimatedMarkdown } from "flowtoken"',
  "streamdown": 'export { Streamdown } from "streamdown"',
  "react-markdown + gfm": 'export { default } from "react-markdown"; export { default as g } from "remark-gfm"',
  "prototype": 'export { Prototype } from "./prototype.jsx"',
  "prototype + sanitized HTML": 'export { Prototype } from "./prototype.jsx"; export { default as r } from "rehype-raw"; export { default as s } from "rehype-sanitize"',
};
const out = {};
for (const [name, contents] of Object.entries(cases)) {
  const r = await bundle(undefined, "production", { entryPoints: undefined, stdin: { contents, resolveDir: here, loader: "jsx" }, metafile: true, alias: {}, external: ["react", "react-dom", "react/jsx-runtime"] });
  const parts = {};
  for (const [f, v] of Object.entries(Object.values(r.metafile.outputs)[0].inputs)) { const m = f.match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/); const k = m ? m[1] : "own code"; parts[k] = (parts[k] || 0) + v.bytesInOutput; }
  const b = r.outputFiles[0].contents;
  out[name] = { minKB: Math.round(b.length / 1e3), gzipKB: Math.round(gzipSync(b).length / 1e3), top: Object.entries(parts).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${Math.round(v / 1e3)}`) };
  console.log(name, JSON.stringify(out[name]));
}
fs.writeFileSync(here + "/results/size.json", JSON.stringify(out, null, 1));
