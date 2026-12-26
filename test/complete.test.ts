import { expect, it } from "vitest";
import { complete } from "../src/complete.js";
const live = (t: string) => complete(t, { quiet: false });
it("closes or holds unfinished marks", () => {
  expect(["Use **", "Use **s", "a [li", "a [link]", "a [link](http", "with `", "with `in", "with `in`", "x ``"].map((t) => live(t).trim()))
    .toEqual(["Use", "Use **s**", "a li", "a link", "a link", "with", "with `in`", "with `in`", "x"]);
});
it("leaves code, tasks and footnotes alone", () => {
  for (const t of ["```js\na[0]", "```js\nlet a = `", "`a[0]`", "- [x]", "See[^1]", "5 < 6"]) expect(live(t)).toBe(t);
});
it("holds the head of a table until it is one", () => {
  expect(["| a", "| a | b |", "| a | b |\n", "| a | b |\n| --"].map(live)).toEqual(["", "", "", ""]);
  for (const t of ["| a | b |\n| --- | -", "| a | b |\n| --- | --- |\n| 1", "| a | b |\nnot a table"]) expect(live(t)).toContain("| a | b |");
});
it("shows marks as text when nothing more comes", () => {
  expect(complete("|x| = 5", { quiet: true })).toBe("|x| = 5");
  expect(complete("5 *", { quiet: true })).toBe("5 *");
});
