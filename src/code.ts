import type { Element, Root, RootContent, Text } from "hast";
import { refractor } from "refractor";
import jsx from "refractor/jsx";
import tsx from "refractor/tsx";
import { classesOf } from "./animate.js";
import type { FlowTokenPlugin } from "./plugin.js";

refractor.register(jsx);
refractor.register(tsx);

const read = (node: Element | Text | RootContent): string => (node.type === "text" ? node.value : "children" in node ? node.children.map(read).join("") : "");

function highlight() {
  const walk = (node: Root | Element) => {
    for (const child of node.children) {
      if (child.type !== "element") continue;
      if (child.tagName !== "pre") { walk(child); continue; }
      for (const code of child.children) {
        if (code.type !== "element") continue;
        const language = classesOf(code).find((c) => c.startsWith("language-"))?.slice(9).toLowerCase();
        if (language && refractor.registered(language)) code.children = refractor.highlight(read(code), language).children as Element["children"];
      }
    }
  };
  return walk;
}

/** Syntax highlighting with Prism, for 38 common languages, with JSX and TSX. */
export const code: FlowTokenPlugin = { name: "code", rehypePlugins: [highlight] };
/** For more languages: `refractor.register(language)`. */
export { refractor };
