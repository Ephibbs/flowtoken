"use client";
import { memo } from "react";
import { AnimatedMarkdown as Core, type AnimatedMarkdownProps } from "./AnimatedMarkdown.js";
import { code } from "./code.js";
import type { FlowTokenPlugin } from "./plugin.js";

const CODE = [code];
const withCode = (plugins?: FlowTokenPlugin[]) => (!plugins?.length ? CODE : plugins.some((p) => p.name === "code") ? plugins : [code, ...plugins]);

/** Markdown from a language model that appears smoothly while it streams, with highlighted code. */
export const AnimatedMarkdown = memo(function AnimatedMarkdown(props: AnimatedMarkdownProps) {
  return <Core {...props} plugins={withCode(props.plugins)} />;
});
export type { AnimatedMarkdownProps };
export { animations, type AnimationName } from "./animations.js";
export type { CustomComponent } from "./elements.js";
export type { FlowTokenPlugin } from "./plugin.js";
