import { contribute } from "@kittycad/plankton";
import { escapeHtml } from "markdown-it/lib/common/utils.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { garden } from "../../contract.ts";
import { did, origin } from "../../identity.js";
import { visible } from "./embed.js";

const profile = actor => "https://bsky.app/profile/" + encodeURIComponent(actor).replaceAll("%3A", ":");
const permalink = (actor, key) => profile(actor) + "/post/" + key;
const web = url => /^https?:\/\//i.test(url) && URL.canParse(url);
const image = url => url?.startsWith("https://cdn.bsky.app/");

// Rich-text ranges count UTF-8 bytes, even when a preceding emoji spans multiple code units.
function richText({ text, facets = [] }) {
  const bytes = Buffer.from(text);
  let end = 0, html = "";
  for (const { index, features } of facets.toSorted((a, b) => a.index.byteStart - b.index.byteStart)) {
    const { byteStart: start, byteEnd: stop } = index;
    if (start < end || stop <= start || stop > bytes.length) continue;
    const feature = features[0];
    const href = feature?.did ? profile(feature.did) : feature?.tag
      ? "https://bsky.app/hashtag/" + encodeURIComponent(feature.tag) : feature?.uri;
    if (!web(href)) continue;
    html += escapeHtml(bytes.toString("utf8", end, start));
    html += `<a href="${escapeHtml(href)}">${escapeHtml(bytes.toString("utf8", start, stop))}</a>`;
    end = stop;
  }
  return html + escapeHtml(bytes.toString("utf8", end));
}

function source({ uri, record, author, embed }) {
  const slug = uri.split("/").pop();
  const { text, facets = [], createdAt } = record;
  const features = facets.flatMap(f => f.features);
  const media = embed?.media ?? embed;
  const images = media?.images?.filter(i => image(i.fullsize) && image(i.thumb)) ?? [];
  const video = media?.thumbnail?.startsWith("https://video.bsky.app/") && media.thumbnail;
  const card = media?.external;
  const external = web(card?.uri) && {
    uri: card.uri, title: card.title,
    path: card.uri.startsWith(origin + "/") && new URL(card.uri).pathname.replace(/\/?$/, "/"),
  };
  const quoted = embed?.record?.record ?? embed?.record;
  const quote = quoted?.value?.$type === "app.bsky.feed.post" && visible(quoted) && {
    url: permalink(quoted.author.did, quoted.uri.split("/").pop()),
    handle: quoted.author.handle, text: quoted.value.text,
  };
  const caption = text.trim().replace(/\s+/g, " ") || images[0]?.alt || external?.title || (video ? "Video" : "Photo");
  const title = [...caption].length > 100 ? [...caption].slice(0, 99).join("").replace(/\s+\S*$/, "") + "…" : caption;
  return {
    src: slug + ".bsky", slug, contents: JSON.stringify({ text, facets }),
    aliases: [uri, permalink(author.handle, slug), permalink(did, slug)],
    links: [...features.map(f => f.uri), external?.uri, quoted?.uri,
      ...(record.embed?.external?.associatedRefs ?? []).map(ref => ref.uri)].filter(Boolean),
    data: {
      title, description: text, created: createdAt, original: permalink(did, slug),
      tags: [...(record.tags ?? []), ...features.map(f => f.tag).filter(Boolean)],
      thumbnail: images[0]?.thumb || video || undefined, images, video, alt: media?.alt, external, quote,
    },
  };
}

export async function archive(signal) {
  const posts = new Map();
  const api = new URL("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed");
  api.search = new URLSearchParams({ actor: did, filter: "posts_no_replies", limit: "100" });
  const seen = new Set();
  while (true) {
    const response = await fetch(api, { signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]) });
    if (!response.ok) throw Error("Bluesky feed returned " + response.status);
    const { feed, cursor } = await response.json();
    for (const { post, reason } of feed) {
      if (reason || post.author.did !== did || post.record.reply || !visible(post)) continue;
      if (post.record.$type === "app.bsky.feed.post") posts.set(post.uri, source(post));
    }
    if (!cursor) return [...posts.values()];
    if (seen.has(cursor)) throw Error("Repeated Bluesky feed cursor");
    seen.add(cursor);
    api.searchParams.set("cursor", cursor);
  }
}

// Never replace the deployed archive with a partial page of results.
// Local edits can reuse the last complete snapshot without a network round trip.
async function load(signal) {
  if (process.env.CI || process.env.NETLIFY) return archive(signal);
  const file = ".bluesky-cache.json";
  let cached;
  try { cached = JSON.parse(readFileSync(file, "utf8")); } catch {}
  if (Date.now() - cached?.time < 300000) return cached.posts;
  let posts;
  try {
    posts = await archive(signal);
  } catch (error) {
    if (!cached || signal.aborted) throw error;
    console.warn("Using cached Bluesky archive:", error.message);
    return cached.posts;
  }
  writeFileSync(file, JSON.stringify({ time: Date.now(), posts }));
  return posts;
}

/** @type {import("../../contract.ts").Capability} */
const renderer = {
  id: "bluesky.render", matches: ".bsky",
  execute: contents => richText(JSON.parse(contents)),
};

export default [
  contribute(garden.kinds, () => ({ id: "bluesky", label: "Bluesky", profile: profile("franknoirot.co"), load })),
  contribute(garden.capabilities, () => renderer),
];
