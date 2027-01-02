import { contribute } from "@kittycad/plankton";
import { garden } from "../../contract.ts";
import { transforms } from "../../markdown.ts";
import { articleText } from "../../article-text.js";
import { publishes, records, site } from "./records.js";

export default [
  // Capture the author's words before any external cards are inserted.
  contribute(transforms, () => ({ note, html }) => {
    if (note && publishes(note)) note.textContent = articleText(html());
  }, { precedence: "high" }),
  contribute(garden.outputs, () => ({
    id: "standard",
    generate(notes) {
      const manifest = records(notes);
      const documents = new Map(manifest.slice(1).map(r => [r.value.path, r.uri]));
      for (const note of notes) {
        const uri = documents.get(note.url);
        if (uri) note.aliases.push(uri);
      }
      return {
        files: { ".well-known/site.standard.publication": site, "standard.json": JSON.stringify(manifest) },
        links: [{ rel: "site.standard.publication", href: site },
          ...Array.from(documents, ([url, href]) => ({ rel: "site.standard.document", url, href }))],
      };
    },
  })),
];
