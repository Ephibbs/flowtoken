import type { Element, Nodes, Root } from "hast";
import type { Nodes as MdNodes, Root as MdRoot } from "mdast";
import { defaultSchema, sanitize, type Schema } from "hast-util-sanitize";
import { defaultUrlTransform } from "react-markdown";

const STANDARD = new Set(defaultSchema.tagNames);
const URLS = new Set(["href", "src", "srcSet", "action", "formAction", "poster", "cite", "data", "xLinkHref"]);

export const hasHtml = (text: string) => /<[a-z!/?]/i.test(text);

/** `<my-tag />` has no end for an HTML parser: everything after it would go inside. */
export function closeCustomTags(tags: string[]) {
  const pattern = new RegExp(`<(${tags.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})((?:\\s(?:"[^"]*"|'[^']*'|[^'">])*?)?)\\s*/>`, "gi");
  const walk = (node: MdNodes) => {
    if (node.type === "html") node.value = node.value.replace(pattern, "<$1$2></$1>");
    else if ("children" in node) node.children.forEach(walk);
  };
  return () => (tree: MdRoot) => { if (tags.length) walk(tree); };
}

/** Attributes for the app's own components: everything, except what could run code or restyle the page. */
function safeProperties(element: Element) {
  return Object.fromEntries(Object.entries(element.properties).flatMap(([key, value]) => {
    if (/^on/i.test(key) || /^(style|srcdoc|ref|key|dangerouslysetinnerhtml)$/i.test(key)) return [];
    if ([...URLS].some((u) => u.toLowerCase() === key.toLowerCase())) {
      const url = defaultUrlTransform(String(value));
      return url ? [[key, url]] : [];
    }
    return [[key, value]];
  }));
}

/** Removes HTML that is not safe, and keeps the tags that have a component. */
export function sanitizeHtml(customTags: string[]) {
  const own = new Set(customTags.filter((t) => !STANDARD.has(t)));
  const general = (defaultSchema.attributes?.["*"] ?? []).filter((a) => a !== "id" && a !== "name");
  const schema: Schema = {
    ...defaultSchema,
    tagNames: [...STANDARD, ...own],
    clobber: [],
    strip: ["script", "style", "title", "noscript", "template"],
    attributes: {
      ...defaultSchema.attributes,
      // remark writes the ids of footnotes with this prefix. Others could collide with the page's.
      "*": [...general, ["id", /^user-content-/]],
      code: [["className", /^language-./, "math-inline", "math-display"]],
      ...Object.fromEntries([...own].map((t) => [t, ["dataFtIndex"]])),
    },
  };
  return () => (tree: Root) => {
    const saved: Element["properties"][] = [];
    const each = (node: Nodes, visit: (e: Element) => void) => {
      if (node.type === "element") visit(node);
      if ("children" in node) node.children.forEach((c) => each(c, visit));
    };
    each(tree, (e) => {
      if (!own.has(e.tagName)) return;
      const index = saved.push(safeProperties(e)) - 1;
      e.properties = { dataFtIndex: index };
    });
    const clean = sanitize(tree, schema) as Root;
    each(clean, (e) => { if (own.has(e.tagName)) e.properties = saved[Number(e.properties.dataFtIndex)] ?? {}; });
    return clean;
  };
}
