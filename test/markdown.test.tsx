// @vitest-environment jsdom
import { act, Component, memo, StrictMode, useState, type ReactNode } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnimatedMarkdown as Markdown } from "../src/index.js";
import { code } from "../src/code.js";
import { AnimatedMarkdown as Core } from "../src/core.js";
import { createMath, math } from "../src/math.js";
import { randomChunks, samples } from "./sample.js";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let el: HTMLElement, root: Root, errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => { vi.useFakeTimers(); el = document.createElement("div"); root = createRoot(el); errors = vi.spyOn(console, "error"); });
afterEach(() => { act(() => root.unmount()); vi.useRealTimers(); const calls = errors.mock.calls; errors.mockRestore(); expect(calls).toEqual([]); });
const show = (node: ReactNode) => act(() => root.render(node));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const animated = () => [...el.querySelectorAll(".ft-word")].map((e) => e.textContent);
const clean = (html: string) => { const d = document.createElement("div"); d.innerHTML = html; d.querySelectorAll("button").forEach((b) => b.remove());
  d.querySelectorAll(".ft-code").forEach((c) => c.replaceWith(...c.childNodes)); d.querySelectorAll("a").forEach((a) => { a.removeAttribute("target"); a.removeAttribute("rel"); });
  d.querySelectorAll<HTMLElement>("[style]").forEach((e) => { const css = e.style.cssText; if (css) e.setAttribute("style", css); else e.removeAttribute("style"); });
  return d.innerHTML.replace(/<!--.*?-->/g, "").replace(/>\s+</g, "><").trim(); };

describe("streaming", () => {
  for (const [name, text] of Object.entries(samples).filter(([k]) => !["html", "tricky"].includes(k)))
    it(`ends as the same page that react-markdown makes: ${name}`, () => {
      let sofar = "";
      for (const chunk of randomChunks(text, 5, 9)) { sofar += chunk; show(<Core content={sofar} />); }
      show(<Core content={text} animation={null} />);
      expect(clean(el.innerHTML)).toBe(clean(renderToString(<ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>)));
    });
  it("adds each word once, and keeps the elements of the words before it", () => {
    show(<Markdown content="One two" />);
    const first = el.querySelector(".ft-word");
    show(<Markdown content="One two three" />);
    expect(animated()).toEqual(["One", "two", "three"]);
    expect(el.querySelector(".ft-word")).toBe(first);
  });
  it("drops the spans when the animation has finished, and animates only new words after a pause", () => {
    show(<Markdown content="One **two** thr" animationDuration="500ms" />);
    wait(400); expect(animated()).toHaveLength(3);
    wait(200); expect(animated()).toEqual([]);
    show(<Markdown content="One **two** three four" animationDuration="500ms" />);
    expect(animated()).toEqual(["four"]);
    expect(el.textContent).toBe("One two three four");
  });
  it("does not touch finished blocks", () => {
    show(<Markdown content={"One\n\nTwo\n\nThree"} />); wait(2000);
    const p = el.querySelector("p")!, node = p.firstChild;
    show(<Markdown content={"One\n\nTwo\n\nThree and four"} />);
    expect(el.querySelector("p")).toBe(p); expect(p.firstChild).toBe(node);
  });
  it("keeps the page when animation becomes null, and shows replaced content correctly", () => {
    show(<Markdown content="Hello world" />); const p = el.querySelector("p");
    show(<Markdown content="Hello world" animation={null} />);
    expect(el.querySelector("p")).toBe(p); expect(clean(el.innerHTML)).toBe("<p>Hello world</p>");
    show(<Markdown content="Oh, Hello world!" />); expect(el.textContent).toBe("Oh, Hello world!");
    show(<Markdown content="Oh, Hello world!" animation="none" />); expect(animated()).toEqual([]);
  });
  it("never shows unfinished marks", () => {
    const text = "Use **strong words** and [a link](https://example.com/a/b) with `inline code` here.";
    for (let i = 1; i <= text.length; i++) { show(<Markdown content={text.slice(0, i)} />); expect(el.textContent, text.slice(0, i)).not.toMatch(/\*|\]|`|https|\($/); }
    expect(el.textContent).toBe("Use strong words and a link with inline code here.");
  });
  it("shows the underline of a space together with its word", () => {
    show(<Markdown content="Go [to the docs](https://example.com) now" />); expect(animated()).toEqual(["Go", "to", " the", " docs", "now"]);
    expect(el.textContent).toBe("Go to the docs now");
  });
  it("animates letters, the old diff mode, and code by line", () => {
    show(<Markdown content="ab c" sep="char" />); expect(animated()).toEqual(["a", "b", "c"]);
    show(<Markdown key={2} content="ab c" sep="diff" />); expect(animated()).toEqual(["ab", "c"]);
    show(<Markdown key={3} content={"```js\nlet a\n\nlet b\n```"} />); expect(el.querySelectorAll(".ft-line")).toHaveLength(2);
    expect(el.querySelector("pre")!.textContent).toBe("let a\n\nlet b\n");
  });
  it("works in strict mode and after a server render", async () => {
    const app = <StrictMode><Markdown content={samples.prose} plugins={[code]} /></StrictMode>;
    const page = document.createElement("div"); page.innerHTML = renderToString(app);
    let second!: Root; await act(async () => { second = hydrateRoot(page, app); });
    expect(page.querySelector("h1")!.textContent).toBe("Title");
    act(() => second.unmount());
  });
});

describe("custom components", () => {
  it("keeps state and elements when the object is written inline", () => {
    let mounted = 0;
    const App = ({ text, label }: any) => <Markdown content={text} customComponents={{ MyTag: ({ children, name }: any) => { useState(() => mounted++); return <i title={name}>{label}{children}</i>; } }} />;
    show(<App text={'First\n\n<mytag name="Evan">in</mytag>\n\nlast'} label="a:" />);
    const p = el.querySelector("p"), i = el.querySelector("i")!;
    expect(i.title).toBe("Evan"); expect(i.textContent).toBe("a:in");
    show(<App text={'First\n\n<mytag name="Evan">in</mytag>\n\nlast words'} label="b:" />);
    expect(el.querySelector("p")).toBe(p); expect(el.querySelector("i")).toBe(i);
    expect(i.textContent).toBe("b:in"); expect(mounted).toBe(1);
  });
  it("accepts self-closing tags, classes and memo, and hides a tag that is not finished", () => {
    class Old extends Component<any> { render() { return <u>{this.props.v}</u>; } }
    const custom = { old: Old, card: memo(({ v }: any) => <s>{v}</s>) };
    show(<Markdown content={'A <old v="1" /> then <card v="2"/> end. <card v="3'} customComponents={custom} />);
    expect(el.textContent).toBe("A 1 then 2 end."); expect(el.querySelector("u")!.closest("p")).not.toBeNull();
  });
  it("gives the text to the component, with animateText", () => {
    show(<Markdown content="<note>some text</note>" customComponents={{ note: ({ children, animateText }: any) => <em data-raw={String(children)}>{animateText(children)}</em> }} />);
    expect(el.querySelector("em")!.dataset.raw).toBe("some text"); expect(animated()).toEqual(["some", "text"]);
    wait(1100); expect(animated()).toEqual([]); expect(el.textContent).toBe("some text");
  });
});

describe("custom components appear with the animation", () => {
  const fresh = () => el.querySelectorAll(".ft-new").length;
  const card = ({ v }: any) => <s>{v}</s>;
  it("once, in a paragraph and on its own, and keeps the element after it", () => {
    show(<Markdown content={'A <card v="1"></card>\n\n<card v="2"></card>\n\nend'} customComponents={{ card }} />);
    expect(fresh()).toBe(2); const s = el.querySelector("s");
    wait(1100); expect(fresh()).toBe(0); expect(el.querySelector("s")).toBe(s);
    show(<Markdown content={'A <card v="1"></card>\n\n<card v="2"></card>\n\nend and more'} customComponents={{ card }} />); expect(fresh()).toBe(0);
    show(<Markdown content={'A <card v="1"></card>\n\n<card v="2"></card>\n\nend and more'} customComponents={{ card }} animation={null} />); expect(el.querySelector("s")).toBe(s);
  });
  it("not twice, when a function, memo or class component uses animateText", () => {
    class Old extends Component<any> { render() { return <u>{this.props.animateText(this.props.children)}</u>; } }
    const fn = ({ children, animateText }: any) => <i>{animateText(children)}</i>;
    show(<Markdown content="<fn>a</fn> <me>b</me> <old>c</old>" customComponents={{ fn, me: memo(fn), old: Old }} />);
    expect(fresh()).toBe(0); expect(animated()).toEqual(["a", "b", "c"]);
  });
  it("also when it gives only text, and not without an animation", () => {
    show(<Markdown content="Now <price></price>" customComponents={{ price: () => "$5 each" }} />); expect(animated()).toEqual(["Now", "$5", "each"]);
    show(<Markdown key={2} content='<card v="1"></card>' customComponents={{ card }} animation={null} />); expect(el.innerHTML).toBe("<p><s>1</s></p>");
  });
  it("without a span between table and list parts", () => {
    show(<Markdown content={"- a\n\n| x |\n|---|\n| y |"} customComponents={{ li: ({ children }: any) => <li>{children}</li>, td: ({ children }: any) => <td>{children}</td> }} />);
    expect(el.querySelector("ul > li")).not.toBeNull(); expect(el.querySelector("tr > td")).not.toBeNull();
  });
});

describe("safe HTML", () => {
  it("removes what could restyle or trick the page", () => {
    show(<Markdown animation={null} content={'Hi <b onclick="x()" style="position:fixed" id="app">bold</b>\n\n<style>.a{display:none}</style>\n\n<iframe src="https://e.example"></iframe>\n\n<form action="https://e.example"><input name="password"></form>\n\n<script>alert(1)</script>\n\n<a href="javascript:alert(1)">x</a> <img src="x" onerror="alert(1)">'} />);
    expect(el.querySelector("style,iframe,form,script,[onclick],[onerror],[style*=fixed],#app,[name]")).toBeNull();
    expect(el.querySelector("b")!.textContent).toBe("bold"); expect(el.textContent).not.toContain("display:none"); expect(el.innerHTML).not.toContain("javascript:");
  });
  it("cleans the attributes of custom tags also", () => {
    let props: any; show(<Markdown content={'<card onclick="x()" style="a:b" href=" javascript:x()" src="https://a.example/i.png" title="ok"></card>'} customComponents={{ card: (p: any) => { props = p; return null; } }} />);
    expect(Object.keys(props).filter((k) => !["node", "animateText"].includes(k)).sort()).toEqual(["src", "title"]);
  });
});

describe("plugins", () => {
  it("highlights code, with themes from both libraries", () => {
    show(<Markdown content={"```js\nconst a = 'x'\n```"} plugins={[code]} />);
    expect(el.querySelector(".token.keyword")!.textContent).toBe("const");
    show(<Markdown content={"```js\nconst a = 'x'\n```"} plugins={[code]} codeStyle={{ keyword: { color: "red" } }} />);
    expect((el.querySelector(".token.keyword") as HTMLElement).style.color).toBe("red");
    show(<Markdown content={"```js\nconst a = 'x'\n```"} plugins={[code]} codeStyle={{ hljs: { background: "black" }, "hljs-keyword": { color: "blue" } }} />);
    expect((el.querySelector(".token.keyword") as HTMLElement).style.color).toBe("blue"); expect((el.querySelector(".ft-code") as HTMLElement).style.background).toBe("black");
  });
  it("highlights code without a plugin, from the first render and on the server, also next to math", () => {
    const js = "```js\nconst a"; const word = '<span class="token keyword">const</span>';
    expect(renderToString(<Markdown content={js} />)).toContain(word);
    show(<Markdown content={js} />); expect(el.innerHTML).toContain(word);
    show(<Markdown key={2} content={js} plugins={[math]} />); expect(el.innerHTML).toContain(word);
    show(<Markdown key={3} content={js} plugins={[code]} />); expect(el.innerHTML).toContain(word);
    show(<Core content={js} />); expect(el.querySelector(".token")).toBeNull(); expect(el.textContent).toContain("const a");
    show(<Core key={2} content={js} plugins={[code]} />); expect(el.innerHTML).toContain(word);
  });
  it("knows the languages of the web", () => {
    for (const l of ["js", "jsx", "ts", "tsx", "css", "html", "json", "bash", "python", "sql", "yaml", "markdown", "diff"]) {
      show(<Markdown key={l} content={`\`\`\`${l}\n<div class="a">1</div> { "a": 1 } # x -- y\nselect 1;\n- a: b\n+ 'c'\n\`\`\``} plugins={[code]} animation={null} />);
      expect(el.querySelector(".token"), l).not.toBeNull();
    }
  });
  it("knows the languages that 1.x users expect", () => {
    const samples = { dockerfile: "FROM node:22", docker: "RUN ls", powershell: "Get-Item $a", toml: "a = 1", dart: "final a = 1;", scala: "val a = 1", graphql: "query { a }", elixir: "def a, do: 1", haskell: "a = 1", hs: "a = 1", nginx: "listen 80;" };
    for (const [l, text] of Object.entries(samples)) { show(<Markdown key={l} content={`\`\`\`${l}\n${text}\n\`\`\``} />); expect(el.querySelector(".token"), l).not.toBeNull(); expect(el.querySelector("code")!.textContent).toBe(text + "\n"); }
  });
  it("leaves an unknown language as text", () => { show(<Markdown content={"```nope\na < b\n```"} plugins={[code]} />); expect(el.querySelector("code")!.textContent).toBe("a < b\n"); });
  it("shows math, also in a message with HTML", () => {
    show(<Markdown content={"Euler $e^{ix}$ <b>b</b>\n\n$$\na\n\nb\n$$"} plugins={[math]} />);
    expect(el.querySelectorAll(".katex").length).toBe(2); expect(el.querySelector(".katex .ft-word")).toBeNull();
    show(<Markdown key={2} content="From $5 to $10" plugins={[createMath({ singleDollar: false })]} />); expect(el.textContent).toBe("From $5 to $10");
  });
  it("copies the code", async () => {
    const writeText = vi.fn(async () => {}); vi.stubGlobal("navigator", { clipboard: { writeText } });
    show(<Markdown content={"```js\nlet a\nlet b\n```"} plugins={[code]} />);
    await act(async () => el.querySelector("button")!.click());
    expect(writeText).toHaveBeenCalledWith("let a\nlet b"); expect(el.querySelector("button")!.getAttribute("aria-label")).toBe("Copied"); vi.unstubAllGlobals();
  });
});
