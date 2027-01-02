import { contribute } from "@kittycad/plankton";
import { readFileSync, readdirSync } from "node:fs";
import { load, JSON_SCHEMA } from "js-yaml";
import { garden, type Fields, type Kind } from "./contract.ts";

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
