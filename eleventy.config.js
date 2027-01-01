import { globSync } from "glob";
import { readFileSync } from "node:fs";
import footnote from "markdown-it-footnote";
import syntaxHighlight from "@11ty/eleventy-plugin-syntaxhighlight";
import { schemas, entry, connections, obsidian } from "./garden.js";

export default function (config) {
  config.setInputDirectory("content/public");
  config.setIncludesDirectory("../../_includes");
  config.addPassthroughCopy({
    "content/public/_assets": "assets",
    "_includes/styles": "styles",
    "_includes/search.js": "search.js",
  });
  config.addPlugin(syntaxHighlight);
  config.addGlobalData("schemas", schemas);
  config.addGlobalData("archives", Object.keys(schemas).filter(k => !schemas[k].standalone));
  config.addGlobalData("layout", "layouts/base.njk");
  config.addWatchTarget("pages", { resetConfig: true });
  for (const name of globSync("*.{njk,md}", { cwd: "pages" })) {
    config.addTemplate(name, readFileSync("pages/" + name, "utf8"));
  }

  config.addPreprocessor("schema", "md", data => {
    const kind = data.page.filePathStem.split("/")[1];
    if (!Object.hasOwn(schemas, kind)) return kind === "colophon" ? undefined : false;
    data.kind = kind;
    data.layout = "layouts/note.njk";
    if (schemas[kind].standalone) data.permalink = "/" + data.page.fileSlug + "/index.html";
  });

  let markdown, notes;
  config.amendLibrary("md", md => {
    markdown = md.use(footnote);
    obsidian(md, () => notes);
  });
  config.addCollection("garden", api => {
    const items = api.getAll().filter(item => item.data.kind);
    notes = items.map(entry);
    items.forEach(({ page }, i) => markdown.parse(page.rawInput, { targets: notes[i].links }));
    const time = n => Date.parse(n.date) || 0;
    return notes.sort((a,b) => time(b) - time(a));
  });
  config.addFilter("connections", connections);
  config.addFilter("section", (all, kind, count) => all.filter(n => n.kind === kind).slice(0, count));
  config.addFilter("lookup", (all, url) => all.find(n => n.url === url));
  config.addFilter("stamp", date => date && new Date(date).toLocaleDateString("en-US", {
    dateStyle: "medium", timeZone: "UTC",
  }));
  return { markdownTemplateEngine: false, templateFormats: ["md", "njk"] };
}
