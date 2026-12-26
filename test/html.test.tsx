// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import rehypeRaw from "rehype-raw";
import remarkGfm from "remark-gfm";
import { expect, it, vi } from "vitest";
import { AnimatedMarkdown as Markdown } from "../src/index.js";
import { safeUrl } from "../src/html.js";

const ours = (t: string, customComponents = {}) => renderToStaticMarkup(<Markdown content={t} animation={null} customComponents={customComponents} />);
const full = (t: string, components = {}) => renderToStaticMarkup(<ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]} components={components}>{t}</ReactMarkdown>);
const same = (html: string) => { const d = document.createElement("div"); d.innerHTML = html; d.querySelectorAll("a").forEach((a) => { a.removeAttribute("target"); a.removeAttribute("rel"); }); return d.innerHTML.replace(/\s*\n\s*/g, ""); };

it("makes the same page as a full HTML parser from the HTML that models write", () => {
  for (const text of [
    "a<br>b<br/>c and H<sub>2</sub>O, x<sup>2</sup>, <kbd>Ctrl</kbd>+<kbd>C</kbd>, <mark>note</mark>",
    "| a | b |\n|---|---|\n| one<br>two | <b>x</b> |",
    "<details>\n<summary>More &amp; more</summary>\n\nInside **the** block\n\n- list\n\n</details>\n\nAfter",
    "<div>\n\n# Title\n\n<p>text <em>soft <strong>both</strong></em></p>\n\n</div>",
    "<table><thead><tr><th>a</th></tr></thead><tbody><tr><td colspan=\"2\">1</td></tr></tbody></table>",
    "<table>\n<tr><td>1<td>2\n<tr><td>3\n</table>",
    "<ul><li>a<li>b<ul><li>c</ul><li>d</ul>",
    "<ol start=\"3\"><li>x</li></ol>\n\n<!-- hidden -->\n\ntext <!-- c --> more",
    "<a href=\"https://example.com/?a=1&amp;b=2\" title=\"T\">link</a> &copy; <u>&lt;tag&gt;</u>",
    "</b> stray </div> ends",
    "5 < 6 and a <= b, x<y",
  ]) expect(same(ours(text)), text).toBe(same(full(text)));
});

it("gives a component the same attributes as a full HTML parser", () => {
  const text = `<card a="1" b='two "x"' c=three d data-id="7" class="p q" title="a &amp; b" colspan="2" disabled cityName="L" href="/x" emoji="🌊">in</card>`;
  const read = (render: (t: string, c: object) => string) => { let seen: any; render(text, { card: ({ node, animateText, ...props }: any) => { seen = props; return null; } }); return seen; };
  expect(read(ours)).toEqual(read(full));
});

it("says once in development which tag it removed, and only for those", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const text = 'a <blink>b</blink> <my-tag>c</my-tag> <b style="color:red">d</b> <card></card> <br> `<marquee>` <unfini';
    ours(text, { card: () => null }); ours(text, { card: () => null });
    expect(warn.mock.calls.map(([m]) => /<([\w-]+)>/.exec(m)![1])).toEqual(["blink", "my-tag"]);
    expect(warn.mock.calls[1][0]).toContain('{ "my-tag": YourComponent }');
    warn.mockClear(); vi.resetModules(); vi.stubEnv("NODE_ENV", "production");
    const { parseHtml } = await import("../src/html.js");
    parseHtml([])()({ type: "root", children: [{ type: "raw", value: "<blink>" } as any] });
    expect(warn).not.toHaveBeenCalled();
  } finally { vi.unstubAllEnvs(); warn.mockRestore(); }
});

it("decides on addresses like react-markdown", () => {
  for (const u of ["https://a.b", "/a:b", "a", "#x:y", "?q=a:b", "javascript:alert(1)", "JaVaScRiPt:x", " javascript:x", "java\nscript:x", "data:text/html,x", "vbscript:x", "mailto:a@b.c", "//evil.example", "blob:x", "\u0001javascript:x"])
    expect(safeUrl(u), u).toBe(defaultUrlTransform(u));
});

it("lets nothing unsafe through, whatever the input", () => {
  const parts = ["<script>", "</script>", "<style>", "</style", ">", "<", "</", "<img src=x onerror=alert(1)>", "<svg onload=alert(1)>", "<a href=\"javascript:alert(1)\">", "<a href='java&#115;cript:alert(1)'>", "<a href=\"&#1;javascript:x\">", "<iframe srcdoc=\"<script>x</script>\">",
    "<b style=\"position:fixed\">", "\"", "'", "=", "`", "\n\n", "\n", " ", "<!--", "-->", "<![CDATA[", "<form action=x>", "<input autofocus onfocus=x>", "<math><mi href=\"javascript:x\">", "<card onclick=x style=y href=\"javascript:x\">", "</card>", "<table><tr><td>", "<p>", "<div onmouseover=x>", "x", "**", "[l](javascript:x)", "![i](javascript:x)",
    "<object data=x>", "<template>", "<base href=//evil>", "<meta http-equiv=refresh>", "<link rel=stylesheet href=x>", "<details open ontoggle=x>", "&lt;script&gt;", "<scr<script>ipt>", "<a\thref=javascript:x>", "<A HREF=JAVASCRIPT:x>", "<img/src=x/onerror=x>", "<card __proto__=x constructor=y>", "\\<b>", "```", "|a|\n|-|\n|"];
  let seed = 7; const next = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
  const tags = new Set("a abbr b blockquote br button code del details div em h1 h2 h3 h4 h5 h6 hr i img input li mark ol p path pre rect section strong summary svg table tbody td tfoot th thead tr ul card".split(" "));
  for (let round = 0; round < 3000; round++) {
    const text = Array.from({ length: 1 + next(12) }, () => parts[next(parts.length)]).join("");
    const box = document.createElement("template");
    box.innerHTML = ours(text, { card: ({ node, animateText, children, ...props }: any) => <section {...props}>{children}</section> });
    box.content.querySelectorAll('link[rel="preload"][as="image"]').forEach((e) => e.remove()); // React's own, for images
    for (const e of box.content.querySelectorAll("*")) {
      const tag = e.tagName.toLowerCase();
      expect(tags.has(tag), `${tag} from ${JSON.stringify(text)}`).toBe(true);
      if (tag === "input") expect(e.getAttribute("type")).toBe("checkbox");
      if (tag === "svg" || tag === "path" || tag === "rect") expect(e.closest(".ft-copy")).not.toBeNull();
      for (const a of e.attributes) {
        expect(/^on|^style$|^srcdoc$/.test(a.name) && !e.closest(".ft-code, td, th, img"), `${a.name} from ${JSON.stringify(text)}`).toBe(false);
        expect(/^on/.test(a.name), text).toBe(false);
        if (/^(href|src)$/.test(a.name)) expect(new URL(a.value, "https://page.example").protocol, text).toMatch(/^https?:$/);
      }
    }
  }
}, 30000);
