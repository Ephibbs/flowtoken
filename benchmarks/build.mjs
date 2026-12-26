import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import path from "node:path";
export const here = path.dirname(fileURLToPath(import.meta.url));
const nm = (p) => path.join(here, "node_modules", p);
export const bundle = (entry, env = "production", extra = {}) => build({
  absWorkingDir: here, entryPoints: [entry], bundle: true, write: false, format: "esm", platform: "browser", outdir: "out",
  minify: env === "production", jsx: "automatic", define: { "process.env.NODE_ENV": JSON.stringify(env) }, logLevel: "error",
  alias: { "flowtoken-next/code": path.join(here, "../dist/code.js"), "flowtoken-next": path.join(here, "../dist/index.js"), react: nm("react"), "react-dom": nm("react-dom") }, ...extra,
});
