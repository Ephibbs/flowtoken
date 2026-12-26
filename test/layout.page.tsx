import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { AnimatedMarkdown as Markdown, animations } from "../src/index.js";
import { code } from "../src/code.js";
const frame = () => new Promise((r) => requestAnimationFrame(r));
const mount = (width: number) => { const el = document.createElement("div"); el.style.cssText = `width:${width}px;font:16px/24px Arial`; document.body.append(el); const root = createRoot(el);
  return { el, show: (x: any) => flushSync(() => root.render(x)), end: () => { root.unmount(); el.remove(); } }; };
const text = "Understanding asynchronous communication requires **considerable familiarity**, with concurrency (and *unpredictable*) distributed infrastructure. ".repeat(4);
/** Where each letter sits on its line. */
const lines = (el: Element) => { const out: string[] = []; let top = -99, line = ""; const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange();
  while (walker.nextNode()) { const n = walker.currentNode as Text; for (let i = 0; i < n.length; i++) { range.setStart(n, i); range.setEnd(n, i + 1); const r = range.getClientRects()[0]; if (!r || !n.data[i].trim()) continue; const mid = Math.round(r.bottom); if (Math.abs(mid - top) > 12) { if (line) out.push(line); line = ""; top = mid; } line += n.data[i]; } }
  return [...out, line].join("\n"); };
Object.assign(window, {
  names: Object.keys(animations),
  async lineBreaks(name: string, sep: "word" | "char") {
    const m = mount(320); let s = ""; for (const c of text.match(/.{1,4}/gs)!) { s += c; m.show(<Markdown content={s} animation={name} sep={sep} animationDuration="0.01s" />); }
    const spans = m.el.querySelectorAll(".ft-word").length; m.el.getAnimations({ subtree: true }).forEach((a) => a.finish()); const streamed = lines(m.el); m.show(<Markdown content={s} animation={null} />); const plain = lines(m.el); m.end();
    return { same: streamed === plain, spans, streamed, plain };
  },
  async starts(inline: boolean) {
    const m = mount(400), fixed = { note: () => null }, starts: string[] = []; const at = (s: string) => <Markdown content={s} animationDuration="0.05s" customComponents={inline ? { note: () => null } : fixed} />;
    m.el.addEventListener("animationstart", (e) => { const word = (e.target as Element).textContent!; if (word !== "word") starts.push(word); }); m.show(at("First words\n\nSecond")); await frame(); await frame();
    let s = "First words\n\nSecond"; for (let i = 0; i < 12; i++) { s += " word"; m.show(at(s)); await frame(); await frame(); if (i === 6) await new Promise((r) => setTimeout(r, 200)); } m.end(); return starts;
  },
  async custom(name: string) {
    const parts = { card: ({ children }: any) => <div className="card" style={{ border: "1px solid", margin: 10 }}>{children}</div>, spin: () => <div className="spin">x</div>, chip: () => <b className="chip">chip</b> };
    const s = 'Text <chip></chip> more\n\n<card>wide</card>\n\n<spin></spin>\n\nend', m = mount(320); let starts = 0;
    const style = document.createElement("style"); style.textContent = "@keyframes own { to { rotate: 9deg } } .spin { animation: own 9s }"; document.head.prepend(style);
    const at = (text: string, animation: any) => <Markdown content={text} animation={animation} animationDuration="0.05s" customComponents={parts} />;
    const box = () => ["card", "chip"].map((c) => { const r = m.el.querySelector(`.${c}`)!, e = m.el.getBoundingClientRect(), b = r.getBoundingClientRect(); return [b.x - e.x, b.y - e.y, b.width, b.height].map(Math.round).join(); }).join(" ");
    m.el.addEventListener("animationstart", (e) => { if ((e.target as Element).matches(".card,.chip")) starts++; });
    m.show(at(s, name)); const names = ["card", "chip", "spin"].map((c) => getComputedStyle(m.el.querySelector(`.${c}`)!).animationName);
    await new Promise((r) => setTimeout(r, 250)); m.show(at(s + " more", name)); await new Promise((r) => setTimeout(r, 100)); const streamed = box(); m.end();
    const n = mount(320); flushSync(() => {}); n.show(at(s + " more", null)); m.el = n.el; const plain = box(); n.end(); style.remove();
    return { names, starts, streamed, plain };
  },
  running() { const m = mount(400); m.show(<Markdown content={"Hello\n\n- a\n\n```js\nlet a\n```"} />); const n = m.el.getAnimations({ subtree: true }).filter((a) => a.playState === "running").length; m.end(); return n; },
  copyButton() { const m = mount(400); m.show(<Markdown content={"Text\n\n```js\nlet a = 1\n```"} plugins={[code]} />); const b = m.el.querySelector("button")!.getBoundingClientRect(), c = m.el.querySelector(".ft-code")!.getBoundingClientRect(); m.end(); return b.top >= c.top && b.bottom <= c.bottom && b.right <= c.right; },
});
