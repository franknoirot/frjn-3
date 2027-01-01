import test from "node:test";
import assert from "node:assert/strict";
import { entry, weave } from "./garden.js";

function note(slug, data = {}) {
  return entry({ url: "/" + slug + "/", page: { fileSlug: slug }, data: { kind: "posts", ...data } });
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
  assert.equal(result.related[0].url, "/d/");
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
