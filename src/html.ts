import { decodeNamedCharacterReference } from "decode-named-character-reference";
import type { Element, ElementContent, Properties, Root, RootContent } from "hast";
import { decodeNumericCharacterReference } from "micromark-util-decode-numeric-character-reference";
import { find, html as schema } from "property-information";

const list = (names: string) => new Set(names.split(" "));
/** Tags that can only format text. All others go, unless the app has a component for them. */
const SAFE = list("a abbr b blockquote br caption cite code dd del details div dl dt em figcaption figure h1 h2 h3 h4 h5 h6 hr i img ins kbd li mark ol p pre q s samp small span strike strong sub summary sup table tbody td tfoot th thead tr tt u ul var wbr");
const VOID = list("area base br col embed hr img input link meta source track wbr");
/** What is inside these goes also: it is not text for the reader. */
const HIDDEN = list("iframe math noembed noframes noscript object script select style svg template textarea title xmp");
/** A paragraph or a heading cannot hold these. */
const NOT_IN_TEXT = list("blockquote details dd div dl dt figcaption figure h1 h2 h3 h4 h5 h6 hr li ol p pre summary table tbody td tfoot th thead tr ul caption");
const TABLE_PARTS = list("table thead tbody tfoot tr");
const ATTRIBUTES: Record<string, string[]> = { a: ["href"], img: ["src", "alt", "width", "height"], ol: ["start"], details: ["open"], td: ["colspan", "rowspan", "align"], th: ["colspan", "rowspan", "align"] };
/** Which open tags end when a new one starts, as HTML does. */
const ENDS: Record<string, Set<string>> = { li: list("li"), dt: list("dt dd"), dd: list("dt dd"), td: list("td th"), th: list("td th"), tr: list("td th tr"), tbody: list("td th tr thead tbody"), tfoot: list("td th tr thead tbody"), p: list("p") };
/** Where that stops: a list in a list item does not end the item. */
const HOLDS = list("ul ol dl table blockquote div details");

const TAG = /<!--[\s\S]*?(?:-->|$)|<[!?][^>]*(?:>|$)|<(\/?)([a-zA-Z][^\s/>]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

const decode = (text: string) => text.replace(/&(?:#(\d{1,7}|x[\da-f]{1,6})|([a-z\d]{1,31}));/gi, (all, number?: string, name?: string) => {
  if (number) return /^x/i.test(number) ? decodeNumericCharacterReference(number.slice(1), 16) : decodeNumericCharacterReference(number, 10);
  return decodeNamedCharacterReference(name!) || all;
});

/** Keeps relative addresses and the protocols that cannot run code. The rule is the one of react-markdown. */
export function safeUrl(value: string): string {
  const colon = value.indexOf(":"), question = value.indexOf("?"), hash = value.indexOf("#"), slash = value.indexOf("/");
  if (colon === -1 || (slash !== -1 && colon > slash) || (question !== -1 && colon > question) || (hash !== -1 && colon > hash)) return value;
  return /^(https?|ircs?|mailto|xmpp)$/i.test(value.slice(0, colon)) ? value : "";
}

function attributes(source: string, tag: string, own: boolean): Properties {
  const out: Properties = {};
  for (const [, rawName, a, b, c] of source.matchAll(ATTRIBUTE)) {
    const name = rawName.toLowerCase();
    if (own ? /^(on.*|style|srcdoc|ref|key|node|children|animatetext|dangerouslysetinnerhtml)$/.test(name) : name !== "title" && !ATTRIBUTES[tag]?.includes(name)) continue;
    if (name in Object.prototype) continue; // such as `constructor`
    const info = find(schema, name);
    if (Object.hasOwn(out, info.property)) continue;
    let value: Properties[string] = decode(a ?? b ?? c ?? "");
    if (/^(href|src|srcset|action|formaction|poster|cite|data|xlink:href)$/.test(name)) { value = safeUrl(value); if (!value) continue; }
    else if (info.boolean || (info.overloadedBoolean && value === "")) value = true;
    else if (info.number && value.trim() !== "" && !Number.isNaN(Number(value))) value = Number(value);
    else if (info.spaceSeparated) value = value.split(/\s+/).filter(Boolean);
    out[info.property] = value;
  }
  return out;
}

declare const process: { env: { NODE_ENV?: string } };
let dev = false;
// Bundlers replace this. In a browser without one, `process` does not exist.
try { dev = process.env.NODE_ENV !== "production"; } catch {}
const warned = new Set<string>();
/** In development, says once for each tag why it is not on the page. */
function warnRemoved(tag: string) {
  if (!dev || warned.has(tag)) return;
  warned.add(tag);
  console.warn(`FlowToken removed the HTML tag <${tag}> from a message. To show it, give it a component: customComponents={{ ${/^[a-z]\w*$/.test(tag) ? tag : JSON.stringify(tag)}: YourComponent }}. If it is meant as text, put it in backticks.`);
}

/**
 * Turns the HTML in a message into elements. It makes only the tags in SAFE and those of the app, so whatever the model
 * writes, nothing else can come out: React builds the page from these elements, never from the HTML itself.
 */
export function parseHtml(customTags: string[]) {
  const own = new Set(customTags);

  const inside = (parent: Root | Element, inText: boolean) => {
    if (parent.type === "element") inText ||= /^(p|h[1-6])$/.test(parent.tagName);
    for (const child of parent.children) if (child.type === "element") inside(child, inText);
    if (!parent.children.some((c) => (c as { type: string }).type === "raw")) return;

    const out: RootContent[] = [];
    const open: Element[] = [];
    let hidden: string | null = null;
    const top = () => open[open.length - 1];
    const add = (node: RootContent) => {
      if (hidden) return;
      if (node.type === "text" && (!node.value || (top() && TABLE_PARTS.has(top().tagName) && !node.value.trim()))) return;
      (top() ? top().children : out).push(node as ElementContent);
    };
    const start = (tagName: string, properties: Properties = {}) => { const e: Element = { type: "element", tagName, properties, children: [] }; add(e); return e; };

    for (const child of parent.children) {
      if ((child as { type: string }).type !== "raw") { add(child); continue; }
      const source = (child as unknown as { value: string }).value;
      let last = 0;
      for (const match of source.matchAll(TAG)) {
        add({ type: "text", value: decode(source.slice(last, match.index)) });
        last = match.index + match[0].length;
        if (!match[2]) continue; // a comment
        const name = match[2].toLowerCase(), closes = !!match[1];
        const custom = own.has(name);
        if (hidden) { if (closes && name === hidden) hidden = null; continue; }
        if (!closes && !custom && !SAFE.has(name)) warnRemoved(name);
        if (HIDDEN.has(name) && !custom) { if (!closes) hidden = name; continue; }
        if (!custom && (!SAFE.has(name) || (inText && NOT_IN_TEXT.has(name)))) continue;
        if (closes) {
          const at = open.findLastIndex((e) => e.tagName === name);
          if (at !== -1) open.length = at;
          continue;
        }
        const ends = custom ? undefined : ENDS[name];
        if (ends) for (let i = open.length - 1; i >= 0 && !HOLDS.has(open[i].tagName) && !own.has(open[i].tagName); i--) if (ends.has(open[i].tagName)) open.length = i;
        if (name === "tr" && top()?.tagName === "table") open.push(start("tbody"));
        const element = start(name, attributes(match[3], name, custom));
        if (!VOID.has(name) && !(custom && /\/\s*$/.test(match[3]))) open.push(element);
      }
      add({ type: "text", value: decode(source.slice(last)) });
    }
    parent.children = out as typeof parent.children;
  };
  return () => (tree: Root) => inside(tree, false);
}
