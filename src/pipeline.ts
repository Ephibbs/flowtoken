import type { Nodes, Root } from "hast";
import { toJsxRuntime, type Components } from "hast-util-to-jsx-runtime";
import type { Root as MdRoot } from "mdast";
import type { ReactElement } from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified, type PluggableList } from "unified";
import { parseHtml, safeUrl } from "./html.js";

export interface Pipeline {
  parse(markdown: string): MdRoot;
  /** Uses the tree up: it cannot be given again. */
  toHast(tree: MdRoot): Root;
  toReact(tree: Root): ReactElement;
}

function cleanUrls(node: Nodes) {
  if (node.type === "element") for (const key of ["href", "src", "cite"]) if (typeof node.properties[key] === "string") node.properties[key] = safeUrl(node.properties[key]);
  if ("children" in node) node.children.forEach(cleanUrls);
}

/** Markdown to React elements. The parser is set up once here, not on each token. */
export function createPipeline(remark: PluggableList, rehype: PluggableList, components: Components, tags: string[]): Pipeline {
  const processor = unified().use(remarkParse).use(remark).use(remarkRehype, { allowDangerousHtml: true }).use(parseHtml(tags)).use(rehype).freeze();
  return {
    parse: (markdown) => processor.parse(markdown) as MdRoot,
    toHast: (tree) => { const hast = processor.runSync(tree) as Root; cleanUrls(hast); return hast; },
    // `node` is only for the app's components. Without it, no tree stays in memory with the elements.
    toReact: (tree) => toJsxRuntime(tree, { Fragment, jsx, jsxs, components, ignoreInvalidStyle: true, passKeys: true, passNode: tags.length > 0 }) as ReactElement,
  };
}
