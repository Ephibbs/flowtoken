// NOT library code. A proof of the design proposed for 2.0, to measure what it can gain:
// only the block that is still growing renders again, and finished blocks drop their animation spans.
import React, { memo, useEffect, useMemo, useState } from "react";
import { marked } from "marked";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { PrismLight } from "react-syntax-highlighter";
import js from "react-syntax-highlighter/dist/esm/languages/prism/javascript";
PrismLight.registerLanguage("javascript", js);

const remark = [remarkGfm];
const SKIP = new Set(["pre", "code"]);
function animateWords() {
  const walk = (node) => {
    if (SKIP.has(node.tagName)) return;
    node.children = node.children.flatMap((c) => {
      if (c.type === "element") { walk(c); return [c]; }
      if (c.type !== "text" || !c.value.trim()) return [c];
      return c.value.split(/(\s+)/).filter(Boolean).map((w) => /^\s/.test(w) ? { type: "text", value: w }
        : { type: "element", tagName: "span", properties: { className: ["ft-word"] }, children: [{ type: "text", value: w }] });
    });
  };
  return walk;
}
const animated = [animateWords], plain = [];
const components = {
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children }) => className?.startsWith("language-")
    ? <PrismLight language={className.slice(9)}>{String(children)}</PrismLight> : <code>{children}</code>,
};
const Block = memo(function Block({ text, live, ms }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => { if (live) return; const t = setTimeout(() => setSettled(true), ms); return () => clearTimeout(t); }, [live, ms]);
  return <ReactMarkdown remarkPlugins={remark} rehypePlugins={settled ? plain : animated} components={components}>{text}</ReactMarkdown>;
});
export function Prototype({ content, ms = 500 }) {
  const blocks = useMemo(() => marked.lexer(content).filter((t) => t.type !== "space").map((t) => t.raw), [content]);
  return blocks.map((b, i) => <Block key={i} text={b} live={i === blocks.length - 1} ms={ms} />);
}
