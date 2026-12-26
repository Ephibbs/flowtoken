"use client";
import { memo, useEffect, useMemo, useState, type CSSProperties } from "react";
import remarkGfm from "remark-gfm";
import { animate, applyCodeStyle } from "./animate.js";
import { animations, needsBox, toMs, type AnimationName } from "./animations.js";
import { createSplitter, definitionsFor, type Block as BlockData } from "./blocks.js";
import { complete } from "./complete.js";
import { animateChildren, customWrapper, Image, Link, Pre, SettingsContext, type CustomComponent, type Settings } from "./elements.js";
import { createPipeline, type Pipeline } from "./pipeline.js";
import type { FlowTokenPlugin } from "./plugin.js";

export interface AnimatedMarkdownProps {
  /** The markdown so far. Give the whole text each time, not only the new part. */
  content: string;
  /** What animates: whole words or single letters. `"diff"` from 1.x is the same as `"word"`. */
  sep?: "word" | "char" | "diff";
  /** A built-in animation or the name of your own keyframes. Set `null` when the message is complete. */
  animation?: AnimationName | (string & {}) | null;
  animationDuration?: string;
  animationTimingFunction?: string;
  /** Components for tags that the model writes, such as `{ chart: Chart }` for `<chart id="1" />`. */
  customComponents?: Record<string, CustomComponent>;
  /** `math` from `flowtoken/math`. With `flowtoken/core`, also `code` from `flowtoken/code`. */
  plugins?: FlowTokenPlugin[];
  /** A Prism or highlight.js theme object. The CSS variables in `styles.css` are the simpler way. */
  codeStyle?: Record<string, any> | null;
  imgHeight?: string;
}

interface Setup {
  pipeline: Pipeline;
  tags: Set<string>;
  math: FlowTokenPlugin["math"];
}
interface BlockProps {
  block: BlockData;
  definitions: string;
  growing: boolean;
  setup: Setup;
  animation: string | null;
  duration: string;
  timing: string;
  sep: "word" | "char";
}

const NO_COMPONENTS: Record<string, CustomComponent> = {};
const NO_PLUGINS: FlowTokenPlugin[] = [];

function sameBlock(a: BlockProps, b: BlockProps) {
  return a.block.text === b.block.text && (Object.keys(a) as (keyof BlockProps)[]).every((k) => k === "block" || a[k] === b[k]);
}

const Block = memo(function Block({ block, definitions, growing, setup, animation, duration, timing, sep }: BlockProps) {
  const { text } = block;
  const [settled, setSettled] = useState(0);
  const [quietText, setQuietText] = useState<string | null>(null);
  const [count] = useState(() => ({ n: 0 }));
  // When nothing new came for the length of the animation, all of it has finished: the spans can go.
  useEffect(() => {
    if (!animation) return;
    const timer = setTimeout(() => { setSettled(count.n); setQuietText(text); }, toMs(duration) + 50);
    return () => clearTimeout(timer);
  }, [text, animation, duration, count]);

  const { pipeline } = setup;
  let source = growing && animation ? complete(text, { math: setup.math, quiet: quietText === text }) : text;
  if (definitions) source += `\n\n${definitions}`;
  // The split has parsed this text already, unless something was added to it.
  const parsed = source === text ? block.tree : undefined;
  block.tree = undefined;
  const tree = pipeline.toHast(parsed ?? pipeline.parse(source));
  if (animation) animate(tree, { sep, settled, count, box: needsBox(animation), customTags: setup.tags, style: `--ft-animation:${animation} ${duration} ${timing};--ft-duration:${duration};--ft-timing:${timing}` });
  return pipeline.toReact(tree);
}, sameBlock);

/** Returns the array from before when it holds the same things, so an inline array is not a change. */
function useSameList<T>(list: T[]): T[] {
  const [box] = useState(() => ({ list }));
  if (box.list.length !== list.length || box.list.some((x, i) => x !== list[i])) box.list = list;
  return box.list;
}

/** Markdown from a language model that appears smoothly while it streams. */
export const AnimatedMarkdown = memo(function AnimatedMarkdown({
  content,
  sep = "word",
  animation: animationName = "fadeIn",
  animationDuration = "1s",
  animationTimingFunction = "ease-in-out",
  customComponents = NO_COMPONENTS,
  plugins = NO_PLUGINS,
  codeStyle = null,
  imgHeight = "20rem",
}: AnimatedMarkdownProps) {
  const animation = !animationName || animationName === "none" ? null : (animations[animationName as AnimationName] ?? animationName);
  const by = sep === "char" ? "char" : "word";
  const tags = useSameList(Object.keys(customComponents).map((t) => t.toLowerCase()));
  const active = useSameList(plugins);

  const setup = useMemo<Setup>(() => ({
    tags: new Set(tags),
    pipeline: createPipeline(
      [remarkGfm, ...active.flatMap((p) => p.remarkPlugins ?? [])],
      [...active.flatMap((p) => p.rehypePlugins ?? []), ...(codeStyle ? [applyCodeStyle(codeStyle)] : [])],
      { a: Link, img: Image, pre: Pre, ...Object.fromEntries(tags.map((t) => [t, customWrapper(t)])) },
      tags,
    ),
    math: active.find((p) => p.math)?.math,
  }), [tags, active, codeStyle]);

  const split = useMemo(() => createSplitter(setup.pipeline.parse), [setup]);
  const { blocks, whole } = useMemo(() => split(content ?? ""), [split, content]);

  const settings = useMemo<Settings>(() => {
    const css: CSSProperties = animation ? { animation: `${animation} ${animationDuration} ${animationTimingFunction}` } : {};
    return {
      animation, css, imgHeight, sep: by, ms: toMs(animationDuration), box: !!animation && needsBox(animation),
      customComponents: Object.fromEntries(Object.entries(customComponents).map(([k, v]) => [k.toLowerCase(), v])),
      animateText: (children) => animateChildren(children, css, !!animation),
    };
  }, [animation, animationDuration, animationTimingFunction, by, imgHeight, customComponents]);

  return (
    <SettingsContext.Provider value={settings}>
      {blocks.map((block, i) => block.label ? null : (
        <Block key={i} block={block} definitions={whole ? "" : definitionsFor(block.text, blocks)} growing={i === blocks.length - 1}
          setup={setup} animation={whole ? null : animation} duration={animationDuration} timing={animationTimingFunction} sep={by} />
      ))}
    </SettingsContext.Provider>
  );
});
