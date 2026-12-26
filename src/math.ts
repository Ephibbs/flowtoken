import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import type { FlowTokenPlugin } from "./plugin.js";

/** Set `singleDollar` to false when your text has prices: `$5 and $10` is math otherwise. */
export const createMath = ({ singleDollar = true } = {}): FlowTokenPlugin => ({
  name: "math",
  remarkPlugins: [[remarkMath, { singleDollarTextMath: singleDollar }]],
  rehypePlugins: [[rehypeKatex, { errorColor: "currentColor" }]],
  math: { inline: singleDollar },
});

/** Math with KaTeX. Import `katex/dist/katex.min.css` also. */
export const math: FlowTokenPlugin = createMath();
