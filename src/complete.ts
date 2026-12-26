import remend, { isWithinCodeBlock } from "remend";

export interface CompleteOptions {
  math?: { inline: boolean };
  /** Nothing new has come for a while, so marks at the end are probably meant as text. */
  quiet: boolean;
}

const cells = (line: string) => line.split("|").filter((c) => c.trim()).length;

/** The first line of a table looks like text with bars until the line under it is there. */
function isTableStart(text: string): boolean {
  if (!/^\s*\|/.test(text)) return false;
  const [head, rule, ...rest] = text.trimEnd().split("\n");
  if (rest.length) return false;
  return rule === undefined || (/^[\s|:-]*$/.test(rule) && cells(rule) < cells(head));
}

/** Closes what the model has not finished yet, so its marks do not show while the text streams. */
export function complete(text: string, { math, quiet }: CompleteOptions): string {
  if (!quiet) {
    if (isTableStart(text)) return "";
    if (!isWithinCodeBlock(text, text.length)) {
      const ticks = /(?<!`)`{1,2}$/.exec(text);
      // An even number of backticks before it: this one opens code that has no text yet.
      if (ticks && (text.slice(0, ticks.index).split("`").length - 1) % 2 === 0) text = text.slice(0, ticks.index);
    }
  }
  const closed = remend(text, { linkMode: "text-only", pendingInlineMarkers: !quiet, comparisonOperators: false, singleTilde: false, katex: !!math, inlineKatex: !!math?.inline });
  if (quiet || !closed.endsWith("]") || isWithinCodeBlock(closed, closed.length)) return closed;
  // `[a link]` waits for its address. Not a footnote, a task or an image.
  return closed.replace(/(?<![!\\\]])\[(?![ xX]\]$|\^)([^[\]]+)\]$/, "$1");
}
