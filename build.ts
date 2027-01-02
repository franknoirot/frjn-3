import { Registry, type Extension } from "@kittycad/plankton";
import { garden } from "./contract.ts";
import kinds from "./kinds.ts";
import { read } from "./vault.ts";
import { markdown } from "./markdown.ts";
import { executor } from "./executors.ts";
import { entry, weave } from "./garden.js";
import bluesky from "./extensions/bluesky/index.ts";
import standard from "./extensions/standard/index.ts";
import { origin } from "./identity.js";
import { render, styles } from "./render.js";

export const extensions = [kinds, markdown, standard, styles, bluesky];

// Keep extension resources alive until sibling tasks have finished on failure.
async function together<T>(jobs: Promise<T>[]) {
  try {
    return await Promise.all(jobs);
  } catch (error) {
    await Promise.allSettled(jobs);
    throw error;
  }
}

/** Discover addresses before parsing wiki links. Weave only after every source
 * has contributed its outbound links, regardless of completion order. */
export async function collect(items: readonly Extension[], options: {
  signal?: AbortSignal; prose?: ReturnType<typeof read>;
} = {}) {
  const { signal = new AbortController().signal, prose } = options;
  signal.throwIfAborted();
  const registry = new Registry();
  try {
    await registry.configure(items);
    const types = registry.get(garden.kinds);
    const sources = (await together(types.map(async type =>
      (await type.load(signal)).map(source => ({ source, note: entry(type, source) }))
    ))).flat();
    const notes = sources.map(item => item.note);
    const execute = executor(registry.get(garden.capabilities), notes, signal);
    const articles = new Map(await together(sources.map(async ({ source, note }) =>
      [note.url, { ...source.data, content: await execute(source, note) }] as const
    )));
    const time = (date?: string) => date ? Date.parse(date) : 0;
    // Dated filenames sort first on a shared day. No filesystem timestamps.
    notes.sort((a, b) => time(b.date) - time(a.date)
      || Number(b.created === b.slug) - Number(a.created === a.slug)
      || a.url.localeCompare(b.url));
    const colophon = prose && { ...prose.data, content: await execute(prose) };
    signal.throwIfAborted();
    const outputs = registry.get(garden.outputs).map(output => output.generate(notes, types));
    return { types, articles, notes: weave(notes, origin), colophon, outputs };
  } finally {
    await registry.dispose();
  }
}

if (import.meta.main) {
  const result = await collect(extensions, { prose: read("pages/colophon.md") });
  render(result);
}
