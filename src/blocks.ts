import remarkParse from "remark-parse";
import { unified, type PluggableList } from "unified";
import type { Nodes, Root } from "mdast";

export interface Block {
  start: number;
  text: string;
  /** Link definitions, `[label]: url`. They show nothing, but other blocks need them. */
  label?: string;
}
export interface Split {
  blocks: Block[];
  /** Footnotes join the whole message, so it cannot be split. */
  whole: boolean;
}

const NEVER_CLOSED = new Set("area base br col embed hr img input link meta source track wbr p li dt dd td th tr tbody thead tfoot option".split(" "));

/** How many HTML tags a piece of markdown leaves open. */
function openTags(node: Nodes): number {
  if (node.type === "html") {
    let open = 0;
    for (const [, close, name, self] of node.value.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<(\/?)([a-zA-Z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*?(\/?)>/g)) {
      if (self || NEVER_CLOSED.has(name.toLowerCase())) continue;
      open += close ? -1 : 1;
    }
    return open;
  }
  return "children" in node ? node.children.reduce((sum, child) => sum + openTags(child), 0) : 0;
}

/**
 * Splits markdown into its top-level blocks. When the content only grew, it parses from the last-but-one block:
 * new text can still change that one (a list goes on after a paragraph that was going to be its next item), but none before it.
 */
export function createSplitter(remarkPlugins: PluggableList): (content: string) => Split {
  const parser = unified().use(remarkParse).use(remarkPlugins);
  let last = "";
  let result: Split = { blocks: [], whole: false };

  return (content) => {
    if (content === last) return result;
    const grew = last !== "" && content.startsWith(last);
    if (grew && result.whole) {
      last = content;
      return (result = { blocks: [{ start: 0, text: content }], whole: true });
    }
    const kept = grew ? result.blocks.slice(0, -2) : [];
    const from = grew ? (result.blocks.at(-2)?.start ?? 0) : 0;
    const tail = content.slice(from);
    const blocks = [...kept];
    let open = 0;
    let whole = false;
    for (const node of (parser.parse(tail) as Root).children) {
      if (node.type === "footnoteDefinition") whole = true;
      let start = node.position!.start.offset!;
      const end = node.position!.end.offset!;
      while (start > 0 && /[ \t]/.test(tail[start - 1])) start--; // the indent belongs to the block
      if (open > 0) {
        const block = blocks[blocks.length - 1];
        blocks[blocks.length - 1] = { start: block.start, text: content.slice(block.start, from + end) };
      } else {
        blocks.push({ start: from + start, text: tail.slice(start, end), ...(node.type === "definition" && { label: node.label ?? node.identifier }) });
      }
      open = Math.max(0, open + openTags(node));
    }
    last = content;
    return (result = whole ? { blocks: [{ start: 0, text: content }], whole } : { blocks, whole });
  };
}

/** The definitions that a block uses, to parse together with it. */
export function definitionsFor(text: string, blocks: Block[]): string {
  if (!text.includes("[")) return "";
  const lower = text.toLowerCase();
  return blocks.filter((b) => b.label && lower.includes(`[${b.label.toLowerCase()}]`)).map((b) => b.text).join("\n");
}
