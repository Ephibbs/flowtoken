# FlowToken

Smooth animations for streaming LLM text in React.

![FlowToken demo](https://nextjs-omega-five-46.vercel.app/demo.gif)

FlowToken shows markdown from a language model while it streams. Each new word fades, blurs or slides in, unfinished markdown stays hidden, and long answers stay fast.

[Demo](https://nextjs-omega-five-46.vercel.app/) · [Changelog](CHANGELOG.md) · [Upgrading from 1.x](#upgrading-from-1x)

## Install

```bash
npm install flowtoken
```

FlowToken needs React 18 or later.

## Use

```jsx
import { AnimatedMarkdown } from "flowtoken";
import "flowtoken/styles.css";

<AnimatedMarkdown content={text} animation="fadeIn" animationDuration="0.5s" />
```

Give `content` the whole text so far each time, not only the new part.

### With the AI SDK

```jsx
"use client";

import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { AnimatedMarkdown } from "flowtoken";
import "flowtoken/styles.css";

export default function Chat() {
  const [input, setInput] = useState("");
  const { messages, sendMessage, status } = useChat();

  return (
    <div>
      {messages.map((message, i) => {
        const streaming = status === "streaming" && i === messages.length - 1;
        const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
        return message.role === "user" ? (
          <p key={message.id}>{text}</p>
        ) : (
          <AnimatedMarkdown key={message.id} content={text} animation={streaming ? "fadeIn" : null} />
        );
      })}
      <form onSubmit={(e) => { e.preventDefault(); sendMessage({ text: input }); setInput(""); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} />
      </form>
    </div>
  );
}
```

Keep the `key` the same while a message streams. A new key starts all of its animations again.

## Props

| Prop | Default | |
|---|---|---|
| `content` | | The markdown so far |
| `animation` | `"fadeIn"` | A name from the list below, your own keyframes, or `null` for none |
| `animationDuration` | `"1s"` | |
| `animationTimingFunction` | `"ease-in-out"` | |
| `sep` | `"word"` | What animates: `"word"` or `"char"` |
| `plugins` | `[]` | `math`, see below |
| `customComponents` | `{}` | Components for your own tags |
| `codeStyle` | | A Prism or highlight.js theme object |
| `imgHeight` | `"20rem"` | Height of images |

Animations: `fadeIn`, `blurIn`, `blurAndSharpen`, `slideUp`, `dropIn`, `slideInFromLeft`, `fadeAndScale`, `bounceIn`, `elastic`, `rotateIn`, `wave`, `typewriter`, `highlight`, `colorTransition`.

For your own, write the keyframes and pass their name:

```css
@keyframes rise {
  from { opacity: 0; transform: translateY(6px); }
}
```

```jsx
<AnimatedMarkdown content={text} animation="rise" />
```

People who ask their system for reduced motion see the text without animation.

## Code

Code is highlighted, in 47 common languages and in JSX and TSX. For more, use Prism's through refractor:

```jsx
import { refractor } from "flowtoken/code";
import zig from "refractor/zig";

refractor.register(zig);
```

The colours follow the `color-scheme` of your page. Change them with CSS variables on any parent:

```css
.chat {
  --ft-code-background: #111;
  --ft-code-text: #eee;
  --ft-code-comment: #888;
  --ft-code-keyword: #c9f;
  --ft-code-string: #9d9;
  --ft-code-number: #fa8;
  --ft-code-function: #8bf;
  --ft-code-tag: #f9a;
  --ft-code-punctuation: #aaa;
}
```

If you never show code, import from `flowtoken/core`. It is the same component without highlighting, 68 KB gzipped instead of 108 KB.

## Math

```bash
npm install remark-math rehype-katex katex
```

```jsx
import { math } from "flowtoken/math";
import "katex/dist/katex.min.css";

<AnimatedMarkdown content={text} plugins={[math]} />
```

`$5 and $10` is math also. If your text has prices, use `createMath({ singleDollar: false })` and write math as `$$x$$`. Call it once, outside your component.

## Custom components

Tell the model to write a tag, and give the tag a component. It gets the attributes as props.

```jsx
const customComponents = {
  weather: ({ city }) => <WeatherCard city={city} />,
  note: ({ children, animateText }) => <aside>{animateText(children)}</aside>,
};

<AnimatedMarkdown content={'It is sunny. <weather city="Lisbon" />'} customComponents={customComponents} />
```

- HTML has no upper case: `<MyTag cityName="x">` gives `mytag` with the prop `cityname`.
- The component appears with the message's animation. If it uses `animateText`, only that text animates.
- To give it an animation of its own, set `animation` in its CSS. `animation: none` turns it off.
- The text inside your tag comes as it is. `animateText` animates it.
- Event handlers, `style` and unsafe links never reach your component.

## HTML

HTML that formats text is shown, such as `<br>`, `<sub>`, `<details>` and tables. All other tags are removed, and so are attributes like `style` and `class`. To allow a tag, such as `iframe`, give it a component and check its `src` there. In development, the console names each tag that was removed.

## Upgrading from 1.x

The props keep their names, and `flowtoken/dist/styles.css` still works. Check these:

1. Code is highlighted as before, with new colours. Less common languages now need `refractor.register`, see [Code](#code).
2. If your model writes HTML, check the tags you need. Unsafe ones now need a component.
3. Custom components that stand on their own, outside a paragraph, now animate also.
4. Replace `sep="diff"` with `"word"`. Both now do the same.
5. If your CSS styles the code block, update it: the markup and classes are new. The Tailwind classes for `pre` are not needed.
6. Your setup most likely stays the same: 1.x already needed React 18 and tools that load ES modules, through `react-markdown`. If your Jest config lists packages to transform, add `flowtoken` to it. To `require` FlowToken in Node, use Node 20.19, 22.12 or later.
7. Import only from `flowtoken`, `flowtoken/core`, `flowtoken/code` and `flowtoken/math`. Other files, such as `flowtoken/dist/components/SplitText`, can no longer be imported.
8. In TypeScript, `sep` is `"word" | "char" | "diff"`. A variable of type `string` gives an error.

## Contributing

`npm test` runs the tests, `npm run storybook` shows the component, and `benchmarks/` measures size, speed and memory. Issues and pull requests are welcome.

## License

[MIT](LICENSE)
