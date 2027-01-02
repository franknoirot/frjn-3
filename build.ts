import { Registry, type Extension } from "@kittycad/plankton";
import { garden } from "./contract.ts";
import kinds, { read } from "./kinds.ts";
import { markdown, embeds, executor } from "./executors.ts";
import { entry, weave } from "./garden.js";
import { render } from "./render.js";

export const extensions = [kinds, markdown, embeds];

/** Discover addresses before parsing wiki links. Weave only after every source
 * has contributed its outbound links, regardless of completion order. */
export async function collect(items: readonly Extension[], { signal = new AbortController().signal, prose }: { signal?: AbortSignal; prose?: ReturnType<typeof read> } = {}) {
  const registry = new Registry();
  try {
    await registry.configure(items);
    const types = registry.get(garden.kinds);
    const sources = (await Promise.all(types.map(async type =>
      (await type.load()).map(source => ({ source, note: entry(type, source) }))
    ))).flat();
    const notes = sources.map(item => item.note);
    const execute = executor(registry.get(garden.capabilities), notes, signal);
    const articles = new Map(await Promise.all(sources.map(async ({ source, note }) =>
      [note.url, { ...source.data, content: await execute(source, note) }] as const
    )));
    const time = (date?: string) => date ? Date.parse(date) : 0;
    notes.sort((a, b) => time(b.date) - time(a.date) || Number(b.created === b.slug) - Number(a.created === a.slug) || a.url.localeCompare(b.url));
    const colophon = prose && { ...prose.data, content: await execute(prose) };
    return { types, articles, notes: weave(notes), colophon };
  } finally {
    await registry.dispose();
  }
}

if (import.meta.main) {
  const result = await collect(extensions, { prose: read("pages/colophon.md") });
  render(result);
}
