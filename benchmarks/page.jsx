import React from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AnimatedMarkdown as Npm } from "flowtoken";
import { AnimatedMarkdown as Next } from "flowtoken-next";
import { code } from "flowtoken-next/code";
import { Streamdown } from "streamdown";
import { doc, chunks } from "./doc.js";

const V = {
  "npm-diff": (c) => <Npm content={c} animationDuration="0.5s" />,
  "npm-word": (c) => <Npm content={c} sep="word" animationDuration="0.5s" />,
  "npm-off": (c) => <Npm content={c} animation={null} />,
  "npm-inline-custom": (c) => <Npm content={c} animationDuration="0.5s" customComponents={{ note: ({ children }) => <b>{children}</b> }} />,
  "next": (c) => <Next content={c} animationDuration="0.5s" />,
  "next-code": (c) => <Next content={c} animationDuration="0.5s" plugins={[code]} />,
  "next-off": (c) => <Next content={c} animation={null} plugins={[code]} />,
  "next-inline-custom": (c) => <Next content={c} animationDuration="0.5s" plugins={[code]} customComponents={{ note: ({ children }) => <b>{children}</b> }} />,
  "react-markdown": (c) => <ReactMarkdown remarkPlugins={[remarkGfm]}>{c}</ReactMarkdown>,
  "streamdown": (c) => <Streamdown animated isAnimating>{c}</Streamdown>,
};
const frame = () => new Promise((r) => requestAnimationFrame(r));
const mount = () => { const el = document.createElement("div"); el.style.width = "640px"; document.body.append(el); return { el, root: createRoot(el) }; };

// Every token as its own update. The time covers React render, commit and layout, not paint.
window.stream = async (name, chars) => {
  const { el, root } = mount(), times = []; let text = "";
  for (const [i, c] of chunks(doc(chars)).entries()) {
    text += c;
    const t = performance.now();
    flushSync(() => root.render(V[name](text)));
    void el.offsetHeight;
    times.push(performance.now() - t);
    if (i % 25 === 0) await frame();
  }
  await new Promise((r) => setTimeout(r, 900));
  window.held = { el, root };
  return { times, nodes: el.querySelectorAll("*").length };
};
// Tokens at a real pace, and the frames the browser managed to show.
window.realtime = async (name, start, seconds, perSecond) => {
  const { root } = mount(), all = chunks(doc(start + seconds * perSecond * 4)), first = start / 4;
  flushSync(() => root.render(V[name](all.slice(0, first).join(""))));
  await new Promise((r) => setTimeout(r, 1000));
  const t0 = performance.now(), gaps = []; let last = t0, shown = 0;
  while (last - t0 < seconds * 1000) {
    const n = Math.floor((last - t0) / 1000 * perSecond);
    if (n !== shown) { shown = n; root.render(V[name](all.slice(0, first + n).join(""))); }
    const now = await frame(); gaps.push(performance.now() - last); last = performance.now();
  }
  return gaps;
};
// Show the message that was just streamed in another way, such as with animations off.
window.finish = (name, chars) => flushSync(() => window.held.root.render(V[name](doc(chars))));
window.once = async (name, chars) => { const { el, root } = mount(); flushSync(() => root.render(V[name](doc(chars)))); await new Promise((r) => setTimeout(r, 300)); window.held = { el, root }; };
// At the pace of a fast model, so only the words of the last moments animate at the same time.
window.paced = async (name, chars, perSecond) => {
  const { el, root } = mount(), all = chunks(doc(chars)), t0 = performance.now(); let shown = 0;
  while (shown < all.length) { await frame(); const n = Math.min(all.length, Math.floor((performance.now() - t0) / 1000 * perSecond)); if (n !== shown) { shown = n; flushSync(() => root.render(V[name](all.slice(0, n).join("")))); } }
  await new Promise((r) => setTimeout(r, 900)); window.held = { el, root };
};
