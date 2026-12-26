import { createContext, createElement, Fragment, isValidElement, useContext, useEffect, useMemo, useRef, useState, type ComponentPropsWithoutRef, type ComponentType, type CSSProperties, type ReactNode } from "react";
import { splitText, type Separator } from "./words.js";

export interface Settings {
  animation: string | null;
  css: CSSProperties;
  ms: number;
  box: boolean;
  sep: Separator;
  imgHeight: string;
  customComponents: Record<string, CustomComponent>;
  animateText: (children: ReactNode) => ReactNode;
}
/** A component or a function for a tag. It gets the tag's attributes, and `animateText` for its own text. */
export type CustomComponent = ComponentType<any> | ((props: any) => ReactNode);

export const SettingsContext = createContext<Settings | null>(null);
const useSettings = () => useContext(SettingsContext)!;

/** Text inside a custom component. */
function AnimatedWords({ text }: { text: string }) {
  const { animation, css, ms, box, sep } = useSettings();
  const [settled, setSettled] = useState(0);
  const parts = splitText(text, sep);
  useEffect(() => {
    if (!animation) return;
    const timer = setTimeout(() => setSettled(parts.length), ms + 50);
    return () => clearTimeout(timer);
  }, [text, animation, ms]);
  if (!animation) return text;
  const className = box && sep === "word" ? "ft-word ft-box" : "ft-word";
  return <>{parts.slice(0, settled).join("")}{parts.map((part, i) => (i < settled ? null : /^\s/.test(part) ? part : <span key={i} className={className} style={css}>{part}</span>))}</>;
}

export function animateChildren(children: ReactNode, css: CSSProperties, on: boolean): ReactNode {
  if (!on) return children;
  return (Array.isArray(children) ? children : [children]).map((child, i) => {
    if (typeof child === "string" || typeof child === "number") return <AnimatedWords key={i} text={String(child)} />;
    if (isValidElement(child)) return <span key={i} className="ft-item" style={css}>{child}</span>;
    return <Fragment key={i}>{child}</Fragment>;
  });
}

/** HTML allows these only directly in their parent, so nothing can go around them. */
const FIXED = new Set("li dt dd summary caption colgroup col thead tbody tfoot tr td th".split(" "));

const wrappers = new Map<string, ComponentType<any>>();
/** One stable component for each tag. It reads the app's component from the context, so an inline object does not rebuild the message. */
export function customWrapper(tag: string): ComponentType<any> {
  let wrapper = wrappers.get(tag);
  if (!wrapper) {
    wrapper = function CustomTag(props) {
      const { customComponents, animateText, animation, css, ms } = useSettings();
      // Decided once: to add or remove the span later would mount the app's component again.
      const [wrapped] = useState(!!animation && !FIXED.has(tag));
      const [fresh, setFresh] = useState(wrapped);
      const [own] = useState(() => ({ animates: false }));
      const ownAnimateText = useMemo(() => (children: ReactNode) => { own.animates = true; return animateText(children); }, [own, animateText]);
      useEffect(() => {
        if (!fresh) return;
        const timer = setTimeout(() => setFresh(false), ms + 50);
        return () => clearTimeout(timer);
      }, [fresh, ms]);
      const custom = customComponents[tag];
      if (!custom) return props.children ?? null;
      const all = { ...props, animateText: ownAnimateText };
      // Called, not created: a function written inline is new on each render, and React would mount it again.
      let out: ReactNode = typeof custom === "function" && !custom.prototype?.isReactComponent ? (custom as (p: any) => ReactNode)(all) : createElement(custom as ComponentType<any>, all);
      if (!wrapped) return out;
      if (typeof out === "string" || typeof out === "number") out = animateText(out);
      const on = fresh && !!animation && !own.animates;
      // A class or memo component calls `animateText` after this render. The ref runs then, before the page is painted.
      return <span ref={() => { if (on && own.animates) setFresh(false); }} className={on ? "ft-custom ft-new" : "ft-custom"} style={on ? { "--ft-animation": css.animation } as CSSProperties : undefined}>{out}</span>;
    };
    wrappers.set(tag, wrapper);
  }
  return wrapper;
}

type WithNode<T extends keyof React.JSX.IntrinsicElements> = ComponentPropsWithoutRef<T> & { node?: unknown };

export function Link({ node, ...props }: WithNode<"a">) {
  return props.href?.startsWith("#") ? <a {...props} /> : <a {...props} target="_blank" rel="noopener noreferrer" />;
}

export function Image({ node, src, alt, title }: WithNode<"img">) {
  const { animation, css, imgHeight } = useSettings();
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  // The image can be ready before React listens, from the cache or a server render.
  useEffect(() => { if (ref.current?.complete) setLoaded(true); }, [src]);
  if (!src) return null;
  const done = () => setLoaded(true);
  return <img ref={ref} src={src} alt={alt ?? ""} title={title} onLoad={done} onError={done} className={loaded && animation ? "ft-image ft-item" : "ft-image"}
    style={{ height: imgHeight, ...(animation && (loaded ? css : { opacity: 0 })) }} />;
}

export function Pre({ node, children, style, ...props }: WithNode<"pre">) {
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (!copied) return; const timer = setTimeout(() => setCopied(false), 2000); return () => clearTimeout(timer); }, [copied]);
  const copy = () => { navigator.clipboard?.writeText((ref.current?.textContent ?? "").replace(/\n$/, "")).then(() => setCopied(true), () => {}); };
  return (
    <div className="ft-code" style={style}>
      <button type="button" className="ft-copy" onClick={copy} aria-label={copied ? "Copied" : "Copy code"}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {copied ? <path d="M20 6L9 17l-5-5" /> : <><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>}
        </svg>
      </button>
      <pre ref={ref} {...props}>{children}</pre>
    </div>
  );
}
