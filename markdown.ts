import { contribute, factory, Facet } from "@kittycad/plankton";
import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import Prism from "prismjs";
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-jsx.js";
import "prismjs/components/prism-yaml.js";
import { garden, type Context } from "./contract.ts";
import { obsidian } from "./garden.js";
import type Token from "markdown-it/lib/token.mjs";
import { previewDescription } from "./article-text.js";

const parser = new MarkdownIt({
  html: true,
  highlight(code, lang) {
    if (!Object.hasOwn(Prism.languages, lang) || typeof Prism.languages[lang] !== "object") return "";
    const cls = 'class="language-' + lang + '"';
    return `<pre ${cls}><code ${cls}>${Prism.highlight(code.replace(/\n$/, ""), Prism.languages[lang], lang)}</code></pre>`;
  },
}).disable("code").use(footnote);
obsidian(parser);

type Transform = (context: Context & { tokens: Token[]; html: () => string }) => void | Promise<void>;
export const transforms = new Facet("markdown.transforms", (hooks: readonly Transform[]) => hooks);

export const markdown = factory({
  create(_, scope) {
    const hooks = scope.observe(transforms);
    return { items: [contribute(garden.capabilities, () => ({
      id: "markdown.render", matches: ".md",
      async execute(contents, context) {
        const env = { ...context, kind: context.note?.kind };
        const tokens = parser.parse(contents, env);
        const html = () => parser.renderer.render(tokens, parser.options, env);
        if (env.note?.excerpt) env.note.description = previewDescription(env.note.description, tokens);
        for (const transform of hooks.value) {
          context.signal.throwIfAborted();
          await transform({ ...context, tokens, html });
        }
        return html();
      },
    }))] };
  },
});
