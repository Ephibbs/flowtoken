import type { PluggableList } from "unified";

/** What `flowtoken/code` and `flowtoken/math` give to the `plugins` prop. Make it once, outside your component. */
export interface FlowTokenPlugin {
  name: string;
  remarkPlugins?: PluggableList;
  rehypePlugins?: PluggableList;
  /** Closes unfinished `$` and `$$` while the text streams. */
  math?: { inline: boolean };
}
