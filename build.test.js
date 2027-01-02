import test from "node:test";
import assert from "node:assert/strict";
import { contribute, factory, Registry } from "@kittycad/plankton";
import { garden } from "./contract.ts";
import { collect, extensions } from "./build.ts";
import { styles } from "./render.js";
import { markdown } from "./markdown.ts";
import bluesky, { embeds } from "./extensions/bluesky/index.ts";
import standard from "./extensions/standard/index.ts";
import feed, { archive } from "./extensions/bluesky/feed.js";
import { did } from "./identity.js";
import { records, publishes } from "./extensions/standard/records.js";

const url = "https://bsky.app/profile/test.example/post/abc";
const notes = contribute(garden.kinds, () => ({
  id: "posts", label: "Posts", excerpt: true,
  load: () => ["one", "two"].map(slug => ({
    slug, src: slug + ".md", data: { created: "2027-01-01" },
    contents: slug === "one" ? "[A thought](" + url + ")" : url,
  })),
}));

function skyPost(key, text, fields = {}) {
  return {
    uri: "at://" + did + "/app.bsky.feed.post/" + key, author: { did, handle: "test.example" },
    record: { $type: "app.bsky.feed.post", createdAt: "2027-01-01T01:00:00Z", text, ...fields },
  };
}

test("a paginated Bluesky feed joins both sides of a thread without syndicating it", async t => {
  const previous = process.env.CI;
  process.env.CI = "true";
  t.after(() => { if (previous === undefined) delete process.env.CI; else process.env.CI = previous; });
  const document = records((await collect([notes, markdown])).notes)[1];
  const text = "🌱 <here> more";
  const post = skyPost("abc", text, {
    facets: [{ index: { byteStart: Buffer.byteLength("🌱 <here> "), byteEnd: Buffer.byteLength(text) },
      features: [{ uri: "https://franknoirot.co/posts/one?ref=sky#part" }] }],
    embed: { external: { associatedRefs: [{ uri: document.uri }] } },
  });
  post.embed = { external: { uri: "https://franknoirot.co/posts/one/", title: "Already linked" } };
  const quote = skyPost("reply", "A quote");
  quote.embed = { record: { uri: post.uri, author: post.author, value: post.record } };
  const skip = skyPost("skip", "Skip me");
  const pages = [
    { feed: [{ post }, { post: skip, reason: {} }, { post: { ...skip, labels: [{}] } },
      { post: skyPost("response", "reply", { reply: {} }) }, { post: { ...skip, author: { did: "other" } } }],
      cursor: "page 2" },
    { feed: [{ post }, { post: quote }] },
  ];
  t.mock.method(globalThis, "fetch", async endpoint => {
    assert.equal(endpoint.searchParams.get("cursor"), pages.length === 2 ? null : "page 2");
    return Response.json(pages.shift());
  });
  const result = await collect([feed, notes, markdown, standard]);
  const sky = result.notes.find(n => n.slug === "abc");
  assert.equal(result.notes.length, 4);
  assert.deepEqual(sky.outgoing.map(n => n.slug), ["one"]);
  assert.deepEqual(sky.incoming.map(n => n.slug).sort(), ["one", "reply"]);
  assert.equal(sky.connections.length, 2);
  assert.equal(records(result.notes).length, 3);
  const files = (await import("./render.js")).pages({ ...result, colophon: {} });
  assert.ok(files.get("bluesky/index.html").includes('href="/bluesky/abc/"'));
  const article = files.get("bluesky/abc/index.html");
  assert.match(article, /🌱 &lt;here&gt; <a href="https:\/\/franknoirot.co[^"]+">more<\/a>/);
  assert.doesNotMatch(article, /Already linked|rel="site.standard.document"/);
});

test("an incomplete feed cannot replace the archive", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ feed: [], cursor: "same" }));
  await assert.rejects(archive(new AbortController().signal), /Repeated/);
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
  const items = [notes, markdown, embeds, standard];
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
    id: "markdown.render", matches: ".md", execute: async () => "",
  }));
  await assert.rejects(collect([notes, markdown, duplicate]), /Duplicate contribution/);
  await assert.rejects(collect([notes, markdown], { signal: AbortSignal.abort() }), /abort/i);
});

test("the site renders the registered types, valid dates and Standard.site discovery offline", async () => {
  const { read } = await import("./vault.ts");
  const { pages } = await import("./render.js");
  const result = await collect(extensions.filter(item => item !== bluesky), { prose: read("pages/colophon.md") });
  const files = pages(result);
  const home = files.get("index.html");
  assert.doesNotMatch(home, /href="\/bluesky\/|rel="me"/);
  assert.ok(!files.has("bluesky/index.html"));
  assert.doesNotMatch(files.get("styles/base.css"), /\.bluesky|\.sky-post/);
  assert.match(files.get("styles/base.css"), /\.letters/);
  assert.ok(files.has("styles/stamp.svg"));
  const manifest = JSON.parse(files.get("standard.json"));
  assert.equal(manifest[0].uri, files.get(".well-known/site.standard.publication"));
  assert.equal(manifest.length, result.notes.filter(publishes).length + 1);
  for (const note of result.notes) {
    const article = files.get(note.url.slice(1) + "index.html");
    assert.ok(home.includes('href="' + note.url + '"'));
    assert.ok(article.includes('class="h-entry"'));
    assert.ok(!article.includes("Invalid Date"), note.url);
    assert.equal(article.includes('rel="site.standard.document"'), publishes(note));
    if (note.kind === "letters") assert.match(article, /Sent \w+ \d+, \d{4}/);
  }
});

test("removing Standard.site leaves previews and ordinary links, without publishing artifacts", async () => {
  const { pages } = await import("./render.js");
  const result = await collect([notes, markdown]);
  const files = pages(result);
  assert.equal(result.notes[0].description, "A thought");
  assert.deepEqual(result.notes[0].aliases, []);
  assert.ok(files.get("posts/one/index.html").includes(url));
  assert.doesNotMatch(files.get("index.html"), /site\.standard/);
  assert.ok(!files.has("standard.json"));
  assert.ok(!files.has(".well-known/site.standard.publication"));
});

test("schema styles follow the cascade contract independently of navigation order", async () => {
  const registry = new Registry();
  try {
    await registry.configure([styles]);
    const [sheet] = registry.get(garden.outputs);
    const css = (...ids) => sheet.generate([], ids.map(id => ({ id }))).files["styles/base.css"];
    const bundle = css("posts", "books");
    assert.equal(bundle, css("books", "posts"));
    assert.ok(bundle.startsWith("@layer reset, tokens, base, layout, components, schemas, interactions, transitions;"));
    for (const id of ["posts", "books"]) {
      assert.ok(bundle.includes(`@layer schemas.${id} {\n  @scope (article.${id}, [data-kind="${id}"])`));
    }
    assert.doesNotMatch(bundle, /@layer schemas\.letters/);
    assert.throws(() => css("../books"), /Invalid schema ID/);
  } finally {
    await registry.dispose();
  }
});
