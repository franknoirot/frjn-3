// Only public Bluesky permalinks become embeds. Never request a URL from Markdown.
const permalink = /^https:\/\/bsky\.app\/profile\/([\w.-]+|did:plc:[a-z2-7]{24})\/post\/([a-zA-Z0-9_-]+)\/?(?:[?#].*)?$/;
const api = "https://public.api.bsky.app/xrpc/";

export async function blueskyPost(url, request = fetch) {
  const [, actor, key] = permalink.exec(url);
  const signal = AbortSignal.timeout(6000);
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
  if (!post || [...post.labels ?? [], ...post.author.labels ?? []].some(l => !l.neg)) return;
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

// Use the garden's first Markdown pass to fetch each post once per build.
// During rendering the original paragraph doubles as the offline fallback.
export function bluesky(md) {
  const cards = new Map();
  md.core.ruler.after("vault", "bluesky", ({ tokens, env }) => {
    const seen = new Set();
    for (const [i, block] of tokens.entries()) {
      if (block.type !== "inline" || tokens[i + 1]?.type !== "paragraph_close") continue;
      const links = block.children.filter(t => t.type === "link_open").map(t => t.attrGet("href"));
      const bare = permalink.test(block.content);
      for (const url of bare ? [block.content] : links) {
        if (!permalink.test(url) || seen.has(url)) continue;
        seen.add(url);
        if (env.note && !cards.has(url)) {
          const pending = blueskyPost(url).then(post => {
            cards.set(url, post && blueskyCard(post, md.utils.escapeHtml));
          }).catch(() => { cards.set(url, null); console.warn("Bluesky embed unavailable:", url); });
          cards.set(url, pending);
        }
        if (env.note) continue;
        const card = cards.get(url);
        if (bare) {
          const href = md.utils.escapeHtml(url);
          block.children = [{ type: "html_inline", content: card || `<a href="${href}">${href}</a>` }];
        } else if (card) {
          (tokens[i + 1].meta ??= []).push(card);
        }
      }
    }
  });
  md.renderer.rules.paragraph_close = (tokens, i, opts, env, renderer) =>
    renderer.renderToken(tokens, i, opts) + (tokens[i].meta ?? []).join("");
  return cards;
}
