import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import { splitText, type Separator } from "./words.js";

export interface AnimateOptions {
  sep: Separator;
  /** Words that move need a box. Words that only fade stay inline. */
  box: boolean;
  /** The CSS variables that the classes read. */
  style: string;
  /** Tags with a component of the app. Their own text stays as it is: the component decides. */
  customTags: Set<string>;
  /** Parts before this one have finished and stay plain. */
  settled: number;
  /** Written while it runs: how many parts there are. */
  count: { n: number };
}

const FADES = new Set(["li", "tr", "hr"]);
/** Their line also goes under the spaces, so a space has to appear with its word. */
const LINED = new Set(["a", "del", "ins", "u", "s"]);
const BLOCKS = new Set("p h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tr td th blockquote pre hr div section details summary br dl dt dd".split(" "));
const text = (value: string): Text => ({ type: "text", value });
const span = (className: string[], children: ElementContent[]): Element => ({ type: "element", tagName: "span", properties: { className }, children });

export const classesOf = (e: Element): string[] => (Array.isArray(e.properties.className) ? e.properties.className.map(String) : []);
const addClass = (e: Element, name: string) => { e.properties = { ...e.properties, className: [...classesOf(e), name] }; };
const isWhole = (e: Element) => e.tagName === "code" || e.tagName === "svg" || e.tagName === "math" || classesOf(e).some((c) => c.startsWith("katex"));

/** Splits code into lines, also inside tokens that go over more than one line. */
function toLines(nodes: ElementContent[]): ElementContent[][] {
  const lines: ElementContent[][] = [[]];
  for (const node of nodes) {
    const parts: ElementContent[][] = node.type === "text" ? node.value.split("\n").map((v) => (v ? [text(v)] : []))
      : node.type === "element" ? toLines(node.children).map((children) => (children.length ? [{ ...node, children }] : []))
      : [[node]];
    parts.forEach((part, i) => { if (i) lines.push([]); lines[lines.length - 1].push(...part); });
  }
  return lines;
}

/** Puts each new word in a span that animates once, when React adds it to the page. */
export function animate(options: AnimateOptions) {
  const { sep, box, style, customTags, settled, count } = options;
  const isNew = () => count.n++ >= settled;

  const words = (value: string, freeStart: boolean, freeEnd: boolean, lined: boolean): ElementContent[] => {
    let held = "";
    const parts = splitText(value, sep);
    const out: ElementContent[] = [];
    const plain = (v: string) => { const last = out[out.length - 1]; if (last?.type === "text") last.value += v; else out.push(text(v)); };
    const space = (i: number, edge: boolean) => (i < 0 || i >= parts.length ? edge : /^\s/.test(parts[i]));
    for (let i = 0; i < parts.length; i++) {
      if (/^\s/.test(parts[i])) { if (lined && !box) held = parts[i]; else plain(parts[i]); continue; }
      if (box && sep === "char") {
        // Letters in boxes would let a line break inside a word, so the word gets a box also.
        const letters: ElementContent[] = [];
        let any = false;
        const from = i;
        for (; i < parts.length && !/^\s/.test(parts[i]); i++) { const fresh = isNew(); any ||= fresh; letters.push(fresh ? span(["ft-word", "ft-box"], [text(parts[i])]) : text(parts[i])); }
        i--;
        if (any) out.push(span(space(from - 1, freeStart) && space(i + 1, freeEnd) ? ["ft-box"] : ["ft-nowrap"], letters));
        else plain(letters.map((l) => (l as Text).value).join(""));
        continue;
      }
      if (!isNew()) { plain(held + parts[i]); held = ""; continue; }
      // A box beside other text without a space would add a place where the line can break.
      out.push(span(box && space(i - 1, freeStart) && space(i + 1, freeEnd) ? ["ft-word", "ft-box"] : ["ft-word"], [text(held + parts[i])]));
      held = "";
    }
    if (held) plain(held);
    return out;
  };

  const edge = (sibling: RootContent | undefined, end: boolean, fallback: boolean) => {
    if (!sibling) return fallback;
    if (sibling.type === "text") return end ? /\s$/.test(sibling.value) : /^\s/.test(sibling.value);
    return sibling.type === "element" && BLOCKS.has(sibling.tagName);
  };

  const lines = (code: Element) => {
    const all = toLines(code.children);
    const from = count.n;
    const filled = all.filter((l) => l.length).length;
    count.n += filled;
    if (count.n <= settled) return;
    let n = from;
    code.children = all.flatMap((line, i) => {
      const out: ElementContent[] = i ? [text("\n")] : [];
      if (line.length) out.push(...(n++ >= settled ? [span(["ft-line"], line)] : line));
      return out;
    });
  };

  const walk = (node: Root | Element, freeStart: boolean, freeEnd: boolean, root: boolean, raw: boolean, lined = false) => {
    const siblings = node.children as RootContent[];
    const next = siblings.flatMap((child, i): RootContent[] => {
      const start = edge(siblings[i - 1], true, freeStart);
      const end = edge(siblings[i + 1], false, freeEnd);
      if (child.type === "text") return raw || !child.value.trim() ? [child] : words(child.value, start, end, lined);
      if (child.type !== "element") return [child];
      const custom = customTags.has(child.tagName);
      if (root && !custom) child.properties = { ...child.properties, style: child.properties.style ? `${child.properties.style};${style}` : style };
      if (custom) walk(child, true, true, root, true);
      else if (child.tagName === "pre") child.children.forEach((c) => { if (c.type === "element") lines(c); });
      else if (isWhole(child)) { if (isNew()) addClass(child, "ft-word"); }
      else {
        if (FADES.has(child.tagName) && isNew()) addClass(child, "ft-fade");
        const block = BLOCKS.has(child.tagName);
        walk(child, block || start, block || end, false, false, lined || LINED.has(child.tagName));
      }
      return [child];
    });
    node.children = next as typeof node.children;
  };

  return () => (tree: Root) => { count.n = 0; walk(tree, true, true, true, false); };
}

/** Colours from a Prism or highlight.js theme object, as in 1.x. */
export function applyCodeStyle(theme: Record<string, Record<string, unknown>>) {
  const css = (o?: Record<string, unknown>) => Object.entries(o ?? {}).map(([k, v]) => `${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}:${v}`).join(";");
  const tokens = (node: Element) => node.children.forEach((c) => {
    if (c.type !== "element") return;
    const style = classesOf(c).map((n) => css(theme[n] ?? theme[`hljs-${n}`])).filter(Boolean).join(";");
    if (style) c.properties = { ...c.properties, style };
    tokens(c);
  });
  const walk = (node: Root | Element) => node.children.forEach((c) => {
    if (c.type !== "element") return;
    if (c.tagName !== "pre") return walk(c);
    c.properties = { ...c.properties, style: css(theme['pre[class*="language-"]'] ?? theme.hljs) };
    c.children.forEach((code) => { if (code.type === "element") tokens(code); });
  });
  return () => (tree: Root) => walk(tree);
}
