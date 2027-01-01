import test from "node:test";
import assert from "node:assert/strict";
import { entry, weave, trails } from "./garden.js";

function note(slug, data = {}) {
  return entry({ url: "/" + slug + "/", page: { fileSlug: slug }, data: { kind: "posts", ...data } });
}

test("Obsidian tags and project tools split on commas, people's names stay intact", () => {
  const book = note("habits", { kind: "books", author: "Clear, James", tags: ["Book", "Design, history"] });
  const project = note("map", { kind: "projects", tools: "Design, QGIS" });
  const [result] = weave([book, project]);
  assert.deepEqual(book.terms, ["clear, james", "design", "history"]);
  assert.deepEqual(result.topics, ["design"]);
  assert.equal(result.related[0].reason, "design");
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
  assert.equal(result.related[0].url, "/d/");
});

test("a homepage thread can follow a backlink, then cross into a third folder", () => {
  const book = note("book", { kind: "books" });
  const post = note("post");
  const project = note("project", { kind: "projects" });
  post.links.add(book.url).add(project.url);
  const paths = trails(weave([post, book, project]));
  assert.deepEqual(paths[0].map(n => n.url), [book.url, post.url, project.url]);
  for (const path of paths) {
    assert.equal(new Set(path.map(n => n.kind)).size, 3);
  }
  assert.deepEqual(trails(weave([book, post])), []);
});

test("card thumbnails use public assets and allow an explicit override", () => {
  assert.equal(note("post").thumbnail, undefined);
  assert.equal(note("book", { kind: "books", coverImg: "_assets/cover.jpg" }).thumbnail, "/assets/cover.jpg");
  assert.equal(note("app", { kind: "projects", image: "app.jpg", thumbnail: "/assets/small.jpg" }).thumbnail, "/assets/small.jpg");
});
