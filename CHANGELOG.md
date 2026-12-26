# Changelog

## 2.0.0

The download is 108 KB gzipped, from 646 KB. Without code highlighting, from `flowtoken/core`, it is 68 KB.

The core is new. Only the part of the message that is still growing renders again, so a long answer stays as fast as a short one.

### Changed (breaking)

- Code is highlighted with Prism instead of highlight.js: 47 common languages, JSX and TSX, and new colours. Add others with `refractor.register` from `flowtoken/code`.
- Only HTML that formats text is shown, such as `<br>`, `<sub>`, `<details>` and tables. Tags like `style`, `iframe` and `form` are removed, and so are the attributes `style`, `class` and event handlers. To allow a tag, give it a component in `customComponents`.
- The package itself is ESM only. 1.x already needed React 18 and ES modules through `react-markdown`, so most setups stay the same.
- `sep="diff"` works as `sep="word"`. Whole words animate, and `"word"` is the default.
- Every custom component animates once when it appears, also outside a paragraph. The span around it no longer changes its layout. A component that uses `animateText` animates only that text.
- The code block has new markup and CSS classes. It does not need Tailwind.
- Only `flowtoken`, `flowtoken/core`, `flowtoken/code`, `flowtoken/math` and the stylesheet can be imported. Other files in `flowtoken/dist` are private.
- The type of `sep` is `"word" | "char" | "diff"`, not `string`.
- The license is MIT in all places.

### Added

- `flowtoken/core`, the component without highlighting.
- A console warning in development that names each HTML tag that was removed.
- `flowtoken/math` for KaTeX.
- Unfinished markdown stays hidden while it streams.
- CSS variables for the code theme, in light and dark.
- Support for `prefers-reduced-motion`.
- Word animation for languages without spaces, such as Chinese, Japanese and Thai.

### Fixed

- An inline `customComponents` object no longer rebuilds the message on each token (#23).
- Words no longer break over two lines, and long chunks no longer drop to a new line.
- Finished text drops its animation spans (#6).
- Setting `animation` to `null` keeps the elements on the page.
- `codeStyle` accepts both Prism and highlight.js themes (#22).
- Self-closing custom tags, `<my-tag />`, no longer swallow the text after them.
