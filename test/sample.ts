/** Markdown that is easy to split in the wrong place. */
export const samples: Record<string, string> = {
  prose: "# Title\n\nFirst **bold** and *soft* text, `code` and [a link](https://example.com).\n\nSecond paragraph\nwith a soft break.\n\n---\n\nSetext\n===\n\nEnd.",
  lists: "Intro\n\n1. one\n\n2. two\n   - nested\n\n     still nested\n\n3. three\n\nBetween\n\n- a\n- b\n\n\n- c\n\n10. ten",
  code: "Look:\n\n```js\nconst a = 1;\n\n\nconst b = `x\ny`;\n```\n\n    indented code\n\n    more of it\n\nafter\n\n~~~\nplain\n~~~",
  table: "| a | b |\n| --- | :-: |\n| 1 | **2** |\n| 3 | 4 |\n\nafter the table",
  quote: "> quote\n> more\nlazy line\n\n> second\n\n- item\n  > inside",
  html: "Before\n\n<details>\n\n<summary>More</summary>\n\nInside **the** block\n\n- list\n\n</details>\n\nAfter <b>bold</b> text",
  definitions: "See [the docs][docs] and [guide].\n\nMore text.\n\n[docs]: https://example.com/docs\n[guide]: https://example.com/guide \"Guide\"\n\nThe end, [again][DOCS].",
  footnotes: "A claim[^1] here.\n\nMore.\n\n[^1]: The source.\n\nLast.",
  unicode: "你好世界，这是一个测试。\n\nこんにちは **世界** 👩‍👩‍👧 end\n\nสวัสดีชาวโลก",
};
export function randomChunks(text: string, seed: number, max = 7): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length;) { seed = (seed * 1103515245 + 12345) % 2147483648; const n = 1 + (seed >> 8) % max; out.push(text.slice(i, i + n)); i += n; }
  return out;
}
Object.assign(samples, {
  tricky: "para\n***\nbold*** or not\n\ntext\n- list\n- list\n\n1\n\n1. a\n\n2\n\n2. b\n\nText\n---\nmore\n===\n\n* a\n\n  b\n\n* * *\n\n+ x\n\n```\nopen\n\n```\n\n\ttabbed\n\n\tcode\n\n<div>\nx\n</div>\n\ny\n<b>z\n\nw</b>\n\n| a |\n| - |\n| b |\nc\n\n[x]\n\n[x]: /u\n'title'\n\nlast",
  crlf: "# A\r\n\r\npara\r\n\r\n- a\r\n\r\n- b\r\n\r\nend",
});
