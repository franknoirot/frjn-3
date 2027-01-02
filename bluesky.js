// Only public Bluesky permalinks become embeds. Never request a URL from Markdown.
const permalink = /^https:\/\/bsky\.app\/profile\/([\w.-]+|did:plc:[a-z2-7]{24})\/post\/([a-zA-Z0-9_-]+)\/?(?:[?#].*)?$/;
const api = "https://public.api.bsky.app/xrpc/";

export function visible(post) {
  return ![...post.labels ?? [], ...post.author.labels ?? []].some(l => !l.neg);
}

export async function blueskyPost(url, request = fetch, cancellation = undefined) {
  const [, actor, key] = permalink.exec(url);
  const timeout = AbortSignal.timeout(6000);
  const signal = cancellation ? AbortSignal.any([timeout, cancellation]) : timeout;
  async function get(path) {
    const response = await request(api + path, { signal });
    if (!response.ok) throw Error(response.status);
    return response.json();
  }
  const did = actor.startsWith("did:") ? actor :
    (await get("com.atproto.identity.resolveHandle?handle=" + actor)).did;
  const uri = "at://" + did + "/app.bsky.feed.post/" + key;
  const { posts } = await get("app.bsky.feed.getPosts?uris=" + encodeURIComponent(uri));
  const post = posts.find(p => p.uri === uri);
  if (!post || !visible(post)) return;
  return post;
}

export function blueskyCard(post, escape) {
  const { author, record, embed, uri } = post;
  const url = "https://bsky.app/profile/" + author.did + "/post/" + uri.split("/").pop();
  const date = new Date(record.createdAt).toLocaleDateString("en-US", { dateStyle: "medium", timeZone: "UTC" });
  const images = (embed?.images ?? embed?.media?.images ?? [])
    .filter(i => i.thumb?.startsWith("https://cdn.bsky.app/"))
    .map(i => `<img loading="lazy" src="${escape(i.thumb)}" alt="${escape(i.alt || "")}">`).join("");
  return `<a class="sky-post" href="${escape(url)}"><strong>${escape(author.displayName || author.handle)}</strong>
    <small>@${escape(author.handle)}</small><span>${escape(record.text)}</span>${images}
    <small>${date} · View on Bluesky ↗</small></a>`;
}

// One cache per mounted extension. Failed requests leave the author's link intact.
/** @returns {Extract<import("./contract.ts").Capability, { phase: "enhance" }>["execute"]} */
export function bluesky(escape) {
  const cards = new Map();
  return async (_, { tokens, signal, note }) => {
    const seen = new Set();
    const inserts = [];
    for (const [i, block] of tokens.entries()) {
      if (block.type !== "inline" || tokens[i + 1]?.type !== "paragraph_close") continue;
      const bare = permalink.test(block.content);
      const links = block.children.filter(t => t.type === "link_open").map(t => t.attrGet("href"));
      for (const url of bare ? [block.content] : links) {
        if (!permalink.test(url)) continue;
        note?.links.add(url);
        if (!cards.has(url)) cards.set(url, blueskyPost(url, fetch, signal)
          .then(post => post && blueskyCard(post, escape))
          .catch(() => console.warn("Bluesky embed unavailable:", url)));
        const card = seen.has(url) ? null : await cards.get(url);
        seen.add(url);
        if (bare) {
          const href = escape(url);
          block.children = [{ type: "html_inline", content: card || `<a href="${href}">${href}</a>` }];
        } else if (card) inserts.push([i + 2, { type: "html_block", content: card }]);
      }
    }
    for (const [index, card] of inserts.reverse()) tokens.splice(index, 0, card);
  };
}
