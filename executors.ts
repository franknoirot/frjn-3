import { contribute, factory } from "@kittycad/plankton";
import MarkdownIt from "markdown-it";
import footnote from "markdown-it-footnote";
import Prism from "prismjs";
import "prismjs/components/prism-bash.js";
import "prismjs/components/prism-typescript.js";
import "prismjs/components/prism-jsx.js";
import "prismjs/components/prism-yaml.js";
import { garden, type Capability, type Note } from "./contract.ts";
import { obsidian } from "./garden.js";
import { bluesky } from "./bluesky.js";
import { articleText, previewDescription } from "./article-text.js";

const parser = new MarkdownIt({
  html: true,
  highlight(code, lang) {
    if (!Object.hasOwn(Prism.languages, lang) || typeof Prism.languages[lang] !== "object") return "";
    const cls = 'class="language-' + lang + '"';
    return `<pre ${cls}><code ${cls}>${Prism.highlight(code.replace(/\n$/, ""), Prism.languages[lang], lang)}</code></pre>`;
  },
}).disable("code").use(footnote);
obsidian(parser);

export const markdown = contribute(garden.capabilities, (): Capability => ({
  id: "markdown.render", matches: ".md", phase: "render",
  async execute(contents, { note, notes, enhance }) {
    const env = { note, notes, kind: note?.kind };
    const tokens = parser.parse(contents, env);
    const html = () => parser.renderer.render(tokens, parser.options, env);
    if (note?.standard) {
      note.description = previewDescription(note.description, tokens);
      note.textContent = articleText(html());
    }
    await enhance(tokens);
    return html();
  },
}));

export const embeds = factory({
  create() {
    const execute = bluesky(parser.utils.escapeHtml);
    return { items: [contribute(garden.capabilities, (): Capability => ({
      id: "bluesky.embed", matches: ".md", phase: "enhance", execute,
    }))] };
  },
});

export function executor(capabilities: readonly Capability[], notes: Note[], signal: AbortSignal) {
  return async ({ src, contents }: { src: string; contents: string }, note?: Note) => {
    const matches = capabilities.filter(c => src.endsWith(c.matches));
    const renders = matches.filter(c => c.phase === "render");
    if (renders.length !== 1) throw Error(`${src}: expected one renderer, found ${renders.length}`);
    const context = { src, signal, notes, note };
    signal.throwIfAborted();
    return renders[0].execute(contents, { ...context, async enhance(tokens) {
      for (const c of matches) if (c.phase === "enhance") {
        await c.execute(contents, { ...context, tokens });
        signal.throwIfAborted();
      }
    } });
  };
}
