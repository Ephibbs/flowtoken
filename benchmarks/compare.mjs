// 1.0.40 and 2.0 side by side, on the same text. PORT=5180 node compare.mjs
import http from "node:http";
import fs from "node:fs";
import { bundle, here } from "./build.mjs";
const read = (p) => fs.readFileSync(`${here}/${p}`, "utf8");
const js = (await bundle("compare.jsx")).outputFiles[0].text;
const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FlowToken 1.0.40 and 2.0</title><style>${read("node_modules/flowtoken/dist/styles.css")}${read("../dist/styles.css")}
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;height:100vh;display:flex;flex-direction:column;background:#151616;color:#e6e7e7;font:15px/1.6 -apple-system,system-ui,sans-serif}#app{display:contents}
nav{display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:12px 16px;font-size:13px}nav select,nav button{height:32px;padding:0 12px;border:0;border-radius:8px;background:#282a2a;color:inherit;font:inherit}nav button{margin-left:auto;background:#e6e7e7;color:#151616;font-weight:600}nav label{display:flex;gap:6px;align-items:center}
main{flex:1;min-height:0;display:grid;grid-template-columns:1fr 1fr;gap:1px;background:#2b2d2d}section{min-width:0;min-height:0;display:flex;flex-direction:column;background:#151616}header{display:flex;flex-wrap:wrap;gap:0 14px;align-items:baseline;padding:10px 16px;font-size:13px;color:#9a9d9d;font-variant-numeric:tabular-nums}header b{color:#e6e7e7;font-size:15px}
.scroll{flex:1;overflow:auto;padding:0 16px 40px}.md{position:relative}.md h2{font-size:19px;line-height:1.3}.md a{color:#8bbcf7}.md table{border-collapse:collapse;font-size:14px}.md th,.md td{padding:6px 12px 6px 0;border-bottom:1px solid #2b2d2d;text-align:left}.md pre{overflow-x:auto;font-size:13px}.place{display:inline-block;padding:6px 12px;border-radius:8px;background:#26352b;color:#a9dcb8;font-weight:600}
</style><div id="app"></div><script type="module">${js.replaceAll("</script", "<\\/script")}</script></html>`;
http.createServer((_, res) => res.writeHead(200, { "content-type": "text/html" }).end(page)).listen(process.env.PORT || 5180);
