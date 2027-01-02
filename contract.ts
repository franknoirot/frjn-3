import { contract, Facet } from "@kittycad/plankton";
import type { entry } from "./garden.js";
import type Token from "markdown-it/lib/token.mjs";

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
  id: string; label: string; singular?: string; standalone?: boolean; standard?: boolean;
  load: (signal: AbortSignal) => Source[] | Promise<Source[]>;
  describe?: (data: Fields, slug: string) => {
    title?: string; created?: string; terms?: (string | undefined)[]; thumbnail?: string;
    author?: string; year?: string | number; subject?: string; to?: string;
  };
};

/** ZDS's executor capabilities, scoped to a build snapshot. One renderer per
 * source, with optional contributions over its parsed Markdown before layout. */
type Context = { src: string; signal: AbortSignal; notes: Note[]; note?: Note };
type Enhancement = (tokens: Token[]) => Promise<void>;
export type Capability = { id: string; matches: string } & (
  | { phase: "render"; execute: (contents: string, context: Context & { enhance: Enhancement }) => Promise<string> }
  | { phase: "enhance"; execute: (contents: string, context: Context & { tokens: Token[] }) => Promise<void> }
);

function unique<T extends { id: string }>(items: readonly T[]) {
  const ids = new Set<string>();
  for (const { id } of items) {
    if (ids.has(id)) throw Error("Duplicate contribution: " + id);
    ids.add(id);
  }
  return items;
}

export const garden = contract({
  kinds: new Facet("garden.kinds", unique<Kind>),
  capabilities: new Facet("executors.capabilities", unique<Capability>),
});
