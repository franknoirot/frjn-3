import { contract, Facet } from "@kittycad/plankton";
import type { entry } from "./garden.js";

export type Note = ReturnType<typeof entry>;
export type Fields = {
  title?: string; created?: string; updated?: string; date?: string; description?: string;
  tags?: string | string[]; category?: string; growthStage?: string;
  thumbnail?: string; image?: string; coverImg?: string; author?: string; editor?: string;
  firstPublished?: number; publishDate?: string; organization?: string; tools?: string;
  subject?: string; to?: string;
  [field: string]: unknown;
};
export type Source = {
  src: string; slug: string; contents: string; data: Fields;
  aliases?: string[]; links?: string[];
};

/** A kind owns its source, indexing policy and paired card/article template. */
export type Kind = {
  id: string; label: string; singular?: string; standalone?: boolean; profile?: string; excerpt?: boolean;
  load: (signal: AbortSignal) => Source[] | Promise<Source[]>;
  describe?: (data: Fields, slug: string) => {
    title?: string; created?: string; terms?: (string | undefined)[]; thumbnail?: string;
    author?: string; year?: string | number; subject?: string; to?: string;
  };
};

/** One matching renderer owns each source. Format-specific hooks stay local. */
export type Context = { src: string; signal: AbortSignal; notes: Note[]; note: Note | undefined };
export type Capability = {
  id: string; matches: string;
  execute: (contents: string, context: Context) => string | Promise<string>;
};

/** Generated resources can advertise themselves site-wide or on one page. */
type Output = {
  id: string;
  generate: (notes: Note[], kinds: readonly Kind[]) => {
    files: Record<string, string>;
    links: { rel: string; href: string; url?: string }[];
  };
};

function unique<T extends { id: string }>(items: readonly T[]) {
  const ids = new Set<string>();
  for (const { id } of items) {
    if (ids.has(id)) throw Error("Duplicate contribution: " + id);
    ids.add(id);
  }
  return items;
}

export const garden = contract({
  outputs: new Facet("garden.outputs", unique<Output>),
  kinds: new Facet("garden.kinds", unique<Kind>),
  capabilities: new Facet("executors.capabilities", unique<Capability>),
});
