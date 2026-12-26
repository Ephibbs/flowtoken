import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { AnimatedMarkdown as Old } from "flowtoken";
import { AnimatedMarkdown as Next } from "flowtoken-next";
import { code } from "flowtoken-next/code";
import { doc, chunks } from "./doc.js";

const intro = `## Planning a weekend in Lisbon

Start in **Alfama**, the oldest neighbourhood, and walk up *before* the trams fill. The [viewpoint at Portas do Sol](https://example.com/portas-do-sol) is best early.

<place name="Miradouro da Graça"></place>

| Time | Place | Cost |
| --- | --- | --- |
| 9:00 | São Jorge Castle | €15 |
| 13:00 | Time Out Market | €20 |
| 16:00 | LX Factory | free |

1. Buy a **Viva Viagem** card at any metro station
2. Load it with \`zapping\` credit
3. Tap in on trams, buses and ferries

\`\`\`js
const day = plan.filter((stop) => stop.open);
for (const stop of day) {
  console.log(\`\${stop.time}  \${stop.name}\`); // print the route
}
\`\`\`

`;
const text = intro + doc(9000), all = chunks(text);
const Place = ({ name }) => <span className="place">{name}</span>;
const fixed = { place: Place };
const names = ["fadeIn", "blurIn", "slideUp", "dropIn", "slideInFromLeft", "fadeAndScale", "bounceIn", "elastic", "rotateIn", "wave", "highlight"];

function App() {
  const [set, setSet] = useState({ animation: "blurIn", speed: 60, inline: false, playing: true });
  const [at, setAt] = useState(0), [stats, setStats] = useState([{ ms: 0, n: 0 }, { ms: 0, n: 0 }]);
  const boxes = [useRef(null), useRef(null)], roots = useRef([]), sum = useRef([0, 0]);
  const done = at >= all.length;
  const draw = (i, C, extra) => {
    if (!boxes[i].current) return;
    roots.current[i] ??= createRoot(boxes[i].current);
    const custom = set.inline ? { place: ({ name }) => <Place name={name} /> } : fixed;
    const t = performance.now();
    flushSync(() => roots.current[i].render(<C content={all.slice(0, at).join("")} animation={set.animation} animationDuration="0.6s" customComponents={custom} {...extra} />));
    void boxes[i].current.offsetHeight;
    sum.current[i] += performance.now() - t;
  };
  useEffect(() => {
    const id = requestAnimationFrame(() => { // outside of React's own render
      if (at % 2) { draw(1, Next, { plugins: [code] }); draw(0, Old); } else { draw(0, Old); draw(1, Next, { plugins: [code] }); }
      for (const b of boxes) { const s = b.current.parentNode; s.scrollTop = s.scrollHeight; }
      if (at % 8 === 0 || done) setStats(boxes.map((b, i) => ({ ms: sum.current[i], n: b.current.querySelectorAll("*").length })));
    });
    return () => cancelAnimationFrame(id);
  }, [at, set]);
  useEffect(() => { if (!set.playing || done) return; const t = setTimeout(() => setAt(at + 1), 1000 / set.speed); return () => clearTimeout(t); }, [at, set, done]);
  const restart = (patch) => { sum.current = [0, 0]; setAt(0); setSet({ ...set, playing: true, ...patch }); };
  const pane = (i, name) => <section><header><b>{name}</b><span>{stats[i].ms < 1000 ? `${Math.round(stats[i].ms)} ms` : `${(stats[i].ms / 1000).toFixed(1)} s`} of work</span><span>{stats[i].n.toLocaleString("en-US")} elements</span></header><div className="scroll"><div className="md" ref={boxes[i]} /></div></section>;
  return <>
    <nav>
      <select aria-label="Animation" value={set.animation} onChange={(e) => restart({ animation: e.target.value })}>{names.map((n) => <option key={n}>{n}</option>)}</select>
      <select aria-label="Speed" value={set.speed} onChange={(e) => setSet({ ...set, speed: +e.target.value })}><option value="15">Slow</option><option value="60">Normal</option><option value="200">Fast</option></select>
      <label><input type="checkbox" checked={set.inline} onChange={(e) => restart({ inline: e.target.checked })} />Inline custom component</label>
      <button onClick={() => (done ? restart() : setSet({ ...set, playing: !set.playing }))}>{done ? "Play again" : set.playing ? "Pause" : "Play"}</button>
    </nav>
    <main>{pane(0, "1.0.40")}{pane(1, "2.0")}</main>
  </>;
}
createRoot(document.getElementById("app")).render(<App />);
