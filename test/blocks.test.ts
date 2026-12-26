import type { Root } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { describe, expect, it } from "vitest";
import { createSplitter, definitionsFor } from "../src/blocks.js";
import { splitText } from "../src/words.js";
import { randomChunks, samples } from "./sample.js";

const parser = unified().use(remarkParse).use(remarkGfm);
const splitter = () => { const split = createSplitter((t) => parser.parse(t) as Root); return (text: string) => { const { blocks, whole } = split(text); return { whole, blocks: blocks.map(({ start, text, label }) => ({ start, text, label })) }; }; };
const fresh = (text: string) => splitter()(text);

describe("splitting", () => {
  for (const [name, text] of Object.entries({ ...samples, all: Object.entries(samples).filter(([k]) => k !== "footnotes").map(([, v]) => v).join("\n\n") }))
    it(`gives the same blocks for growing text as for the whole: ${name}`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const split = splitter();
        let sofar = "";
        for (const chunk of randomChunks(text, seed)) { sofar += chunk; expect(split(sofar)).toEqual(fresh(sofar)); }
      }
    }, 30000);
  it("starts again when the content is replaced", () => {
    const split = splitter();
    split(samples.prose);
    expect(split(samples.lists)).toEqual(fresh(samples.lists));
    expect(split("")).toEqual({ blocks: [], whole: false });
  });
  it("keeps finished blocks as the same objects", () => {
    const split = createSplitter((t) => parser.parse(t) as Root);
    const before = split("one\n\ntwo\n\nthree\n\nfour").blocks;
    const after = split("one\n\ntwo\n\nthree\n\nfour more").blocks;
    expect(after[0]).toBe(before[0]);
    expect(after[1]).toBe(before[1]);
  });
  it("keeps an open tag and what is inside together", () => {
    expect(fresh("a\n\n<note>\n\ntext\n\n</note>\n\nb").blocks.map((b) => b.text)).toEqual(["a", "<note>\n\ntext\n\n</note>", "b"]);
  });
  it("finds the definitions of a block", () => {
    const { blocks } = fresh(samples.definitions);
    expect(definitionsFor(blocks[0].text, blocks)).toContain("example.com/guide");
    expect(definitionsFor("More text.", blocks)).toBe("");
  });
});

describe("words", () => {
  it("loses nothing", () => {
    for (const text of Object.values(samples)) for (const sep of ["word", "char"] as const) expect(splitText(text, sep).join("")).toBe(text);
  });
  it("splits languages without spaces, and keeps an emoji whole", () => {
    expect(splitText("你好世界，这是一个测试", "word").length).toBeGreaterThan(3);
    expect(splitText("👩‍👩‍👧é", "char")).toHaveLength(2);
  });
});
