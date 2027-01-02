import test from "node:test";
import assert from "node:assert/strict";
import { contribute, factory } from "@kittycad/plankton";
import { garden } from "./contract.ts";
import { collect } from "./build.ts";
import { markdown, embeds } from "./executors.ts";
import { records } from "./standard.js";

const url = "https://bsky.app/profile/test.example/post/abc";
const notes = contribute(garden.kinds, () => ({
  id: "posts", label: "Posts", standard: true,
  load: () => ["one", "two"].map(slug => ({
    slug, src: slug + ".md", data: { created: "2027-01-01" },
    contents: slug === "one" ? "[A thought](" + url + ")" : url,
  })),
}));

test("a second source and renderer join the graph without syndicating remote posts", async () => {
  const feed = contribute(garden.kinds, () => ({
    id: "sky", label: "Bluesky",
    load: async () => [{
      slug: "abc", src: "abc.at", data: {}, contents: "In reply",
      aliases: [url], links: ["https://franknoirot.co/posts/one?ref=sky#part"],
    }],
  }));
  const renderer = contribute(garden.capabilities, () => ({
    id: "sky.render", matches: ".at", phase: "render",
    execute: async text => "<p>" + text + "</p>",
  }));
  const result = await collect([feed, renderer, notes, markdown]);
  const sky = result.notes.find(n => n.kind === "sky");
  assert.equal(result.articles.get(sky.url).content, "<p>In reply</p>");
  assert.deepEqual(sky.outgoing.map(n => n.slug), ["one"]);
  assert.deepEqual(sky.incoming.map(n => n.slug), ["one"]);
  assert.deepEqual(sky.connections, ["/posts/one/"]);
  assert.ok(result.articles.get("/posts/one/").content.includes(url));
  assert.equal(records(result.notes).length, 3);
});

test("embeds run once per URL per build, after author text, with offline fallback", async t => {
  const did = "did:plc:aaaaaaaaaaaaaaaaaaaaaaaa";
  let requests = 0;
  t.mock.method(globalThis, "fetch", async endpoint => {
    requests++;
    if (requests > 2) throw Error("offline");
    return Response.json(endpoint.includes("resolveHandle") ? { did } : { posts: [{
      uri: "at://" + did + "/app.bsky.feed.post/abc", author: { did, handle: "test.example" },
      record: { text: "Remote <text>", createdAt: "2026-01-01" },
    }] });
  });
  const items = [notes, markdown, embeds];
  const first = await collect(items);
  assert.equal(requests, 2);
  for (const { content } of first.articles.values()) assert.match(content, /Remote &lt;text&gt;/);
  assert.equal(first.notes[0].textContent, "A thought");
  assert.equal(first.notes[0].description, "A thought");
  assert.equal(first.notes[1].textContent, url);
  const next = await collect(items);
  assert.equal(requests, 3);
  for (const { content } of next.articles.values()) {
    assert.ok(content.includes('href="' + url + '"'));
    assert.doesNotMatch(content, /sky-post/);
  }
});

test("assembly rejects duplicate IDs and releases owners on failed builds", async () => {
  let disposed = false;
  const owner = factory({ create: () => ({ items: [notes], dispose() { disposed = true; } }) });
  await assert.rejects(collect([owner]), /expected one renderer/);
  assert.equal(disposed, true);
  const duplicate = contribute(garden.capabilities, () => ({
    id: "markdown.render", matches: ".md", phase: "render", execute: async () => "",
  }));
  await assert.rejects(collect([notes, markdown, duplicate]), /Duplicate contribution/);
  await assert.rejects(collect([notes, markdown], { signal: AbortSignal.abort() }), /abort/i);
});

test("the site renders the registered types, valid dates and Standard.site discovery offline", async () => {
  const { default: kinds, read } = await import("./kinds.ts");
  const { pages } = await import("./render.js");
  const result = await collect([kinds, markdown], { prose: read("pages/colophon.md") });
  const files = pages(result);
  const home = files.get("index.html");
  const manifest = JSON.parse(files.get("standard.json"));
  assert.equal(manifest[0].uri, files.get(".well-known/site.standard.publication"));
  assert.equal(manifest.length, result.notes.filter(n => n.standard).length + 1);
  for (const note of result.notes) {
    const article = files.get(note.url.slice(1) + "index.html");
    assert.ok(home.includes('href="' + note.url + '"'));
    assert.ok(article.includes('class="h-entry"'));
    assert.ok(!article.includes("Invalid Date"), note.url);
    assert.equal(article.includes('rel="site.standard.document"'), Boolean(note.standard));
    if (note.kind === "letters") assert.match(article, /Sent \w+ \d+, \d{4}/);
  }
});
