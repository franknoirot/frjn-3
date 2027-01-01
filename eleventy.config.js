import { articleText, previewDescription } from "./article-text.js";
import { site, documentRecord, records } from "./standard.js";
import { bluesky } from "./bluesky.js";
import { globSync } from "glob";
import { readFileSync } from "node:fs";
import footnote from "markdown-it-footnote";
import syntaxHighlight from "@11ty/eleventy-plugin-syntaxhighlight";
import { schemas, entry, weave, obsidian } from "./garden.js";

export default function (config) {
  config.setInputDirectory("public");
  config.setIncludesDirectory("../_includes");
  config.addPassthroughCopy({
    "public/_assets": "assets",
    "_includes/styles/inter": "styles/inter",
    "_includes/styles/stamp.svg": "styles/stamp.svg",
    "_includes/styles/base.css": "styles/base.css",
    "_includes/thread-touch.js": "thread-touch.js",
    "_includes/thread-hover.js": "thread-hover.js",
    "_includes/threads.js": "threads.js",
    "_includes/search.js": "search.js",
  });
  config.addPlugin(syntaxHighlight);
  // Mapbox embeds use a public browser token supplied by the host.
  config.addTransform("mapbox", html => html.replaceAll("access_token=MAPBOX_PUBLIC_TOKEN",
    "access_token=" + encodeURIComponent(process.env.MAPBOX_PUBLIC_TOKEN || "")));
  config.addGlobalData("schemas", schemas);
  config.addGlobalData("publicationUri", site);
  config.addFilter("documentUri", note => documentRecord(note)?.uri);
  config.addFilter("standardRecords", notes => JSON.stringify(records(notes)));
  config.addTemplate("publication.njk", site, { layout: false, permalink: "/.well-known/site.standard.publication" });
  config.addTemplate("standard.njk", "{{ collections.garden | standardRecords | safe }}", {
    layout: false, permalink: "/standard.json",
  });
  config.addGlobalData("archives", Object.keys(schemas).filter(k => !schemas[k].standalone));
  config.addGlobalData("layout", "layouts/base.njk");
  config.addWatchTarget("pages", { resetConfig: true });
  const pages = globSync("*.{njk,md}", { cwd: "pages" });
  for (const name of pages) {
    config.addTemplate(name, readFileSync("pages/" + name, "utf8"));
  }

  config.addPreprocessor("schema", "md", data => {
    if (pages.includes(data.page.filePathStem.slice(1) + ".md")) return;
    const kind = data.page.filePathStem.split("/")[1];
    if (!Object.hasOwn(schemas, kind)) return false;
    data.kind = kind;
    data.layout = "layouts/note.njk";
    if (schemas[kind].standalone) data.permalink = "/" + data.page.fileSlug + "/index.html";
  });

  let markdown, notes, cards;
  config.amendLibrary("md", md => {
    markdown = md.use(footnote);
    obsidian(md, () => notes);
    cards = bluesky(md);
  });
  config.addCollection("garden", async api => {
    cards.clear();
    const items = api.getAll().filter(item => item.data.kind);
    notes = items.map(entry);
    items.forEach(({ page }, i) => {
      const note = notes[i];
      const env = { note };
      const tokens = markdown.parse(page.rawInput, env);
      if (note.kind === "posts" || note.kind === "now") {
        note.description = previewDescription(note.description, tokens);
        note.textContent = articleText(markdown.renderer.render(tokens, markdown.options, env));
      }
    });
    await Promise.all(cards.values());
    const time = n => Date.parse(n.date) || 0;
    return weave(notes.sort((a, b) => time(b) - time(a)));
  });
  const topics = all => [...new Set(all.flatMap(n => n.topics))].sort();
  config.addFilter("topics", topics);
  config.addTemplate("topic.njk", "", {
    gridView: true,
    pagination: { data: "collections.garden", size: 1, alias: "topic", before: topics },
    permalink: "/topics/{{ topic | slugify }}/index.html",
  });
  config.addFilter("tagged", (all, term) => all.filter(n => n.topics.includes(term)));
  config.addFilter("section", (all, kind, count) => all.filter(n => n.kind === kind).slice(0, count));
  // Only ship titles for the far ends of threads outside this grid.
  config.addFilter("threadTitles", notes => {
    const visible = new Set(notes.map(n => n.url));
    return Object.fromEntries(notes.flatMap(note => [...note.incoming, ...note.outgoing])
      .filter(n => !visible.has(n.url)).map(n => [n.url, n.title]));
  });
  config.addFilter("lookup", (all, url) => all.find(n => n.url === url));
  config.addFilter("stamp", date => date && new Date(date).toLocaleDateString("en-US", {
    dateStyle: "medium", timeZone: "UTC",
  }));
  return { markdownTemplateEngine: false, templateFormats: ["md", "njk"] };
}
