# Changelog

## 2.0.0

The core is new. Only the part of the message that is still growing renders again, so a long answer stays as fast as a short one.

### Changed (breaking)

- Code highlighting is a plugin: `import { code } from "flowtoken/code"` and `plugins={[code]}`.
- HTML from the model is sanitized. `style`, `iframe`, `form` and similar tags, event handlers and `style` attributes are removed. To allow a tag, give it a component in `customComponents`.
- The package is ESM only and needs React 18 or later.
- `sep="diff"` works as `sep="word"`. Whole words animate, and `"word"` is the default.
- A custom component is no longer put in an animated span. Use `animateText` in the component for that.
- The code block has new markup and CSS classes. It does not need Tailwind.
- The license is MIT in all places.

### Added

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
