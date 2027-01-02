import { articleText } from "./extensions/standard/text.js";
import { previewDescription } from "./preview.js";
import { blueskyPost, blueskyCard } from "./extensions/bluesky/embed.js";
import { documentRecord, records, site } from "./extensions/standard/records.js";
import test from "node:test";
import assert from "node:assert/strict";
import { entry, weave } from "./garden.js";

import { Registry } from "@kittycad/plankton";
import kinds from "./kinds.ts";
import { garden } from "./contract.ts";

const registry = new Registry();
await registry.configure(kinds);
const types = registry.get(garden.kinds);
await registry.dispose();

function note(slug, data = {}) {
  const type = types.find(t => t.id === (data.kind || "posts"));
  return entry(type, { slug, data });
}

test("Obsidian tags and project tools split on commas, people's names stay intact", () => {
  const book = note("habits", { kind: "books", author: "Clear, James", tags: ["Book", "Design, history"] });
  const project = note("map", { kind: "projects", tools: "Design, QGIS" });
  const [result, other] = weave([book, project]);
  assert.deepEqual(book.terms, ["clear, james", "design", "history"]);
  assert.deepEqual(result.topics, ["design"]);
  assert.equal(result.related[0].reason, "design");
  assert.equal(other.related[0].author, "Clear, James");
});

test("a link contributes a backlink and a path to another note without recommending itself", () => {
  const [a, b, c] = ["a", "b", "c"].map(slug => note(slug));
  a.links.add(a.url).add(b.url);
  b.links.add(c.url);
  const [first, middle] = weave([a, b, c]);
  assert.deepEqual(first.outgoing, [b]);
  assert.deepEqual(middle.incoming, [a]);
  assert.deepEqual(middle.related, []);
  assert.equal(first.related[0].url, c.url);
  assert.equal(first.related[0].reason, "via b");
});

test("specific terms outrank broad genres", () => {
  const [result] = weave([
    note("a", { tags: "fiction, comedy" }), note("b", { tags: "fiction" }),
    note("c", { tags: "fiction" }), note("d", { tags: "comedy" }),
  ]);
  assert.equal(result.related[0].url, "/posts/d/");
});

test("grid connections include direct references in either direction exactly once", () => {
  const book = note("book", { kind: "books" });
  const post = note("post", { category: "cities" });
  const project = note("project", { kind: "projects" });
  const other = note("other", { category: "cities" });
  post.links.add(post.url).add(book.url);
  book.links.add(post.url);
  project.links.add(post.url);
  const [woven, source, target, unrelated] = weave([post, project, book, other]);
  assert.deepEqual(woven.connections, [project.url, book.url]);
  assert.deepEqual(source.connections, [post.url]);
  assert.deepEqual(target.connections, [post.url]);
  assert.deepEqual(unrelated.connections, []);
});

test("card thumbnails use public assets and allow an explicit override", () => {
  assert.equal(note("post").thumbnail, undefined);
  assert.equal(note("book", { kind: "books", coverImg: "_assets/cover.jpg" }).thumbnail, "/assets/cover.jpg");
  assert.equal(note("app", { kind: "projects", image: "app.jpg", thumbnail: "/assets/small.jpg" }).thumbnail, "/assets/small.jpg");
});

test("Bluesky embeds resolve handles and fall back for unavailable or labelled posts", async () => {
  const url = "https://bsky.app/profile/author.test/post/abc";
  const uri = "at://did:plc:example/app.bsky.feed.post/abc";
  const posts = [];
  const request = async path => {
    assert.equal(new URL(path).origin, "https://public.api.bsky.app");
    return { ok: true, json: () => path.includes("resolveHandle") ? { did: "did:plc:example" } : { posts } };
  };
  assert.equal(await blueskyPost(url, request), undefined);
  posts.push({ uri, author: { labels: [{ val: "!no-unauthenticated" }] } });
  assert.equal(await blueskyPost(url, request), undefined);
  posts[0].author.labels = [];
  assert.equal(await blueskyPost(url, request), posts[0]);
});

test("Bluesky cards escape remote text and only load images from the Bluesky CDN", () => {
  const card = blueskyCard({
    uri: "at://did:plc:example/app.bsky.feed.post/abc",
    author: { did: "did:plc:example", handle: "test.example" },
    record: { text: "<script>", createdAt: "2026-01-01" },
    embed: { images: [{ thumb: "https://cdn.bsky.app/img/test", alt: "A photo" }, { thumb: "https://other.test" }] },
  }, s => s.replaceAll("<", "&lt;"));
  assert.match(card, /alt="A photo"/);
  assert.doesNotMatch(card, /<script>|other.test/);
});

test("Standard.site identity survives edits and distinguishes posts published the same day", () => {
  const created = "2025-04-12";
  const post = note("post", { created });
  const edited = note("post", { created, updated: "2025-05-01", title: "New title" });
  const result = documentRecord(edited);
  assert.equal(result.uri, documentRecord(post).uri);
  assert.match(result.uri, /\/site\.standard\.document\/[234567a-z]{13}$/);
  assert.notEqual(result.uri, documentRecord(note("other", { created })).uri);
  assert.equal(result.value.publishedAt, created + "T12:00:00.000Z");
  assert.equal(result.value.updatedAt, "2025-05-01T12:00:00.000Z");
  assert.equal(result.value.site, site);
  assert.throws(() => records([post, edited]), /Duplicate/);
});

test("Posts and Now share readable text and preserve their original record keys", () => {
  const now = note("2027-01-01", { kind: "now" });
  now.url = "/now/2027-01-01/";
  now.textContent = articleText('<p>A <a href="/link">link</a> &amp; <em>emphasis</em>.</p><p>Next.</p>');
  const post = note("post", { created: "2025-04-12" });
  post.textContent = articleText('<h2>Code</h2><pre><code>  x &lt; y</code></pre>');
  const all = records([now, post, note("book", { kind: "books" })]);
  assert.equal(all.length, 3);
  assert.equal(all[0].uri, site);
  assert.equal(all[0].value.icon.mimeType, "image/jpeg");
  assert.ok(all[1].uri.endsWith("/3n5yvdafnj55c"));
  assert.equal(all[1].value.textContent, "A link & emphasis.\n\nNext.");
  assert.match(all[2].value.textContent, /Code\n\n  x < y/);
  const date = new Date(all[1].value.publishedAt);
  assert.equal(date.toLocaleDateString("en-US", { timeZone: "America/New_York" }), "1/1/2027");
});

test("a prose edit updates the existing AT Protocol document", async () => {
  const { writesFor } = await import("./extensions/standard/sync.js");
  const post = note("entry", { created: "2025-04-12", kind: "posts" });
  post.url = "/posts/entry/";
  const before = documentRecord({ ...post, textContent: "old" });
  const after = documentRecord({ ...post, textContent: "new" });
  const [write] = writesFor([after], new Map([[before.uri, before.value]]));
  assert.equal(write.$type, "com.atproto.repo.applyWrites#update");
  assert.equal(write.value.textContent, "new");
});

test("deploy hook publishes only changed site metadata from production main", async t => {
  const { default: hook } = await import("./netlify/functions/deploy-succeeded.mjs");
  const { writesFor } = await import("./extensions/standard/sync.js");
  const all = records([{ ...note("2026-12-31", { kind: "now" }), textContent: "A winter note." }]);
  all[1].value.path = "/now/2026-12-31/";
  const current = new Map(all.map(r => [r.uri, r.value]));
  assert.deepEqual(writesFor(all, current), []);
  assert.throws(() => writesFor([{ ...all[1], value: { ...all[1].value, $type: "app.bsky.feed.post" } }], current));
  const prior = process.env.STANDARD_APP_PASSWORD;
  process.env.STANDARD_APP_PASSWORD = "test-only";
  t.after(() => {
    if (prior === undefined) delete process.env.STANDARD_APP_PASSWORD;
    else process.env.STANDARD_APP_PASSWORD = prior;
  });
  const replies = [];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, ...options });
    return Response.json(replies.shift());
  });
  const event = (context, branch) => ({ json: async () => ({ payload: { context, branch } }) });
  await hook(event("deploy-preview", "main"));
  await hook(event("production", "experiment"));
  assert.equal(calls.length, 0);
  const did = site.split("/")[2];
  const pages = [{service:[{type:"AtprotoPersonalDataServer",serviceEndpoint:"https://example.org"}]},
    {cid:"before"}, {records:[all[0]]}, {records:[]}];
  const fake = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (url, options) =>
    url.endsWith("site.standard.publication") ? new Response(site) : fake(url, options));
  replies.push(all, ...pages, {did, accessJwt:"test"}, all, {});
  await hook(event(undefined, "main"), { deploy: { context: "production" } });
  const writes = calls.filter(c => c.url.endsWith("applyWrites"));
  assert.equal(writes.length, 1);
  assert.equal(writes[0].headers.Authorization, "Bearer test");
  const batch = JSON.parse(writes[0].body);
  assert.equal(batch.swapCommit, "before");
  assert.deepEqual(batch.writes.map(w => w.value), [all[1].value]);
  replies.push(all, ...pages, {did, accessJwt:"test"}, [all[0]]);
  await assert.rejects(hook(event("production", "main")), /newer/);
  assert.equal(calls.filter(c => c.url.endsWith("applyWrites")).length, 1);
});

test("previews prefer authored descriptions and skip headings, photos and link markup", () => {
  const paragraph = { type: "paragraph_open", level: 0 };
  const tokens = [
    { type: "heading_open" }, paragraph, { children: [{ type: "image", content: "cover.jpg" }] },
    paragraph, { children: [{ type: "text", content: "Look" }, { type: "softbreak" },
      { type: "link_open" }, { type: "text", content: "here." }, { type: "link_close" }] },
    paragraph, { children: [{ type: "text", content: "Second paragraph." }] },
  ];
  assert.equal(previewDescription("My summary", tokens), "My summary");
  assert.equal(previewDescription("  ", tokens), "Look here.");
  assert.equal(previewDescription(null, []), undefined);
});

test("previews end at a sentence or truncate a long opening sentence at a word", () => {
  const excerpt = content => previewDescription(null, [
    { type: "paragraph_open", level: 0 }, { children: [{ type: "text", content }] },
  ]);
  const long = "word ".repeat(80);
  assert.equal(excerpt("Short sentence. Another " + long), "Short sentence.");
  assert.match(excerpt(long), /word…$/);
  assert.ok(excerpt(long).length <= 225);
});

test("a deployment without publication discovery skips the publishing account", async t => {
  const { default: hook } = await import("./netlify/functions/deploy-succeeded.mjs");
  const request = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  await hook({ json: async () => ({ payload: { context: "production", branch: "main" } }) });
  assert.equal(request.mock.callCount(), 1);
});
