export type Separator = "word" | "char";

// Scripts written without spaces. Their words come from Intl.Segmenter.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const segmenters: Partial<Record<"word" | "grapheme", Intl.Segmenter>> = {};

function segment(text: string, granularity: "word" | "grapheme"): string[] {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return Array.from(text);
  const segmenter = (segmenters[granularity] ??= new Intl.Segmenter(undefined, { granularity }));
  return Array.from(segmenter.segment(text), (s) => s.segment);
}

/** Splits text into the parts that animate, and the white space between them. Joined, they are the text again. */
export function splitText(text: string, sep: Separator): string[] {
  return text.split(/(\s+)/).filter(Boolean).flatMap((part) => {
    if (/^\s/.test(part)) return [part];
    if (sep === "char") return segment(part, "grapheme");
    return UNSPACED.test(part) ? segment(part, "word") : [part];
  });
}
