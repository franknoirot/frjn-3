import { cpSync, readFileSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import slugify from "@sindresorhus/slugify";
import nunjucks from "nunjucks";
import { contribute } from "@kittycad/plankton";
import { garden } from "./contract.ts";

export const styles = contribute(garden.outputs, () => ({
  id: "styles",
  generate(_, kinds) {
    // Keep the cascade independent of navigation order. Embedded notes start a new scope.
    const schemas = kinds.map(k => k.id).sort().map(id => {
      if (!/^[a-z][a-z0-9-]*$/.test(id)) throw Error("Invalid schema ID: " + id);
      const css = readFileSync(`extensions/${id}/style.css`, "utf8").replace(/^./gm, "    $&");
      return `@layer schemas.${id} {
  @scope (article.${id}, [data-kind="${id}"]) to (:scope :is(article, .embed)) {
${css}  }
}`;
    });
    const css = [readFileSync("_includes/styles/base.css", "utf8"), ...schemas].join("\n");
    return {
      files: { "styles/base.css": css },
      links: [{ rel: "stylesheet", href: "/styles/base.css" }],
    };
  },
}));

const slug = value => slugify(value, { decamelize: false });
const tagged = (notes, term) => notes.filter(n => n.topics.includes(term));

function templates() {
  const env = new nunjucks.Environment(new nunjucks.FileSystemLoader(["_includes", "pages", "extensions"]));
  env.addFilter("slugify", slug);
  env.addFilter("tagged", tagged);
  env.addFilter("section", (notes, kind) => notes.filter(n => n.kind === kind));
  env.addFilter("stamp", date => date && new Date(date).toLocaleDateString("en-US", {
    dateStyle: "medium", timeZone: "UTC",
  }));
  env.addFilter("threadTitles", notes => {
    const visible = new Set(notes.map(n => n.url));
    return Object.fromEntries(notes.flatMap(note => [...note.incoming, ...note.outgoing])
      .filter(n => !visible.has(n.url)).map(n => [n.url, n.title]));
  });
  return env;
}

export function pages({ types, articles, notes: garden, colophon, outputs }) {
  const env = templates();
  const schemas = Object.fromEntries(types.map(t => [t.id, t]));
  const archives = types.filter(t => !t.standalone).map(t => t.id);
  const terms = [...new Set(garden.flatMap(n => n.topics))].sort();
  const standalone = garden.filter(n => schemas[n.kind].standalone);
  const common = { schemas, archives, standalone, garden, terms };
  const files = new Map();
  const links = outputs.flatMap(output => output.links);
  for (const output of outputs) for (const [path, body] of Object.entries(output.files)) {
    if (/^(?:\/|.*\\)|(?:^|\/)\.\.?(?:\/|$)/.test(path) || files.has(path)) throw Error("Invalid output: " + path);
    files.set(path, body);
  }
  function page(url, data, template) {
    if (!/^\/(?:[^/\\]+\/)*$/.test(url) || url.split("/").some(p => p === "." || p === ".."))
      throw Error("Invalid path: " + url);
    const path = url.slice(1) + "index.html";
    if (files.has(path)) throw Error("Duplicate page: " + url);
    const context = { ...data, ...common, page: { url }, links: links.filter(l => !l.url || l.url === url) };
    if (template) context.content = env.render(template, context);
    files.set(path, env.render("layouts/base.njk", context).replaceAll("access_token=MAPBOX_PUBLIC_TOKEN",
      "access_token=" + encodeURIComponent(process.env.MAPBOX_PUBLIC_TOKEN || "")));
  }
  page("/", { title: "Frank Noirot", gridView: true });
  for (const archive of archives) page("/" + archive + "/", { archive, gridView: true });
  for (const topic of terms) page("/topics/" + slug(topic) + "/", { topic, gridView: true });
  for (const note of garden) page(note.url, { ...articles.get(note.url), kind: note.kind, note }, "layouts/note.njk");
  page("/topics/", { title: "Topics" }, "topics.njk");
  page("/search/", { title: "Search" }, "search.njk");
  page("/colophon/", colophon);
  return files;
}

export function render(result) {
  const files = pages(result);
  // Stage a complete tree so failed builds and removed notes leave no partial pages.
  const dir = mkdtempSync("_site-");
  try {
    cpSync("public/_assets", dir + "/assets", { recursive: true });
    for (const name of ["styles/inter",
      "thread-touch.js", "thread-hover.js", "threads.js", "search.js"])
      cpSync("_includes/" + name, dir + "/" + name, { recursive: true });
    for (const [path, content] of files) {
      mkdirSync(dirname(dir + "/" + path), { recursive: true });
      writeFileSync(dir + "/" + path, content);
    }
    rmSync("_site", { recursive: true, force: true });
    renameSync(dir, "_site");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`Built ${[...files.keys()].filter(p => p.endsWith(".html")).length} pages from ${result.notes.length} notes.`);
}
