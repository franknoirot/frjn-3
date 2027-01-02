import { contribute } from "@kittycad/plankton";
import { readFileSync, readdirSync } from "node:fs";
import { load, JSON_SCHEMA } from "js-yaml";
import { garden, type Fields, type Kind } from "./contract.ts";
import { split } from "./garden.js";

export function read(src: string) {
  const raw = readFileSync(src, "utf8");
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!match) throw Error("Missing front matter: " + src);
  const data = load(match[1], { schema: JSON_SCHEMA });
  if (!data || typeof data !== "object" || Array.isArray(data)) throw Error("Expected fields in " + src);
  return { src, data: data as Fields, contents: raw.slice(match[0].length) };
}

export function folder(kind: Omit<Kind, "load">) {
  const dir = "public/" + kind.id;
  return contribute(garden.kinds, () => ({
    ...kind,
    load: () => readdirSync(dir).sort().filter(name => name.endsWith(".md"))
      .map(name => ({ ...read(dir + "/" + name), slug: name.slice(0, -3) })),
  }));
}

export const posts = folder({ id: "posts", label: "Posts", singular: "Post", standard: true,
  describe: d => ({ terms: [d.category], thumbnail: d.coverImg }) });
export const books = folder({ id: "books", label: "Books", singular: "Book",
  describe: d => ({ terms: [d.author, d.editor, d.category], author: d.author || d.editor,
    year: d.firstPublished || d.publishDate, thumbnail: d.coverImg }) });
export const projects = folder({ id: "projects", label: "Projects", singular: "Project",
  describe: d => ({ terms: [d.organization, ...split(d.tools)], thumbnail: d.image }) });
export const letters = folder({ id: "letters", label: "Letters", singular: "Letter",
  describe: d => ({ terms: [d.to], title: d.subject || "Letter to " + d.to, to: d.to, subject: d.subject }) });
export const now = folder({ id: "now", label: "Now", standard: true,
  describe: (_, slug) => ({ created: slug }) });
export const pages = folder({ id: "pages", label: "Pages", singular: "Page", standalone: true });

export default [posts, books, projects, letters, now, pages];
