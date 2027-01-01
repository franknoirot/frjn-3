// Each public folder contributes its label and the fields readers can follow.
// The same entries drive archives, search, and both directions of a link.
const split = value => [value].flat().filter(Boolean).flatMap(text => text.split(/,\s*/));

export const schemas = {
  posts: { label: "Posts", singular: "Post", terms: d => [d.category] },
  books: { label: "Books", singular: "Book", terms: d => [d.author, d.editor, d.category] },
  projects: { label: "Projects", singular: "Project", terms: d => [d.organization, ...split(d.tools)] },
  letters: { label: "Letters", singular: "Letter", terms: d => [d.to] },
  now: { label: "Now" },
  pages: { label: "Pages", singular: "Page", standalone: true },
};

function asset(src) {
  if (!src || /^([a-z]+:|\/)/i.test(src)) return src;
  return "/assets/" + src.replace(/^_assets\//, "");
}

export function entry({ data, url, page }) {
  const { kind, title, subject, updated, created, date, tags } = data;
  const fields = schemas[kind].terms?.(data) ?? [];
  const terms = [...fields, ...split(tags)].flat().filter(Boolean)
    .map(s => s.trim().toLowerCase()).filter(t => t && !["book", "post"].includes(t));
  const image = data.thumbnail || data.coverImg || data.image;
  return {
    kind, url, slug: page.fileSlug, label: schemas[kind].singular || schemas[kind].label,
    title: title || subject || (data.to && "Letter to " + data.to) || page.fileSlug,
    created: kind === "now" ? page.fileSlug : created,
    date: updated || created || (kind === "now" ? page.fileSlug : date),
    terms: [...new Set(terms)], category: data.category, stage: data.growthStage, description: data.description,
    thumbnail: asset(image),
    author: data.author || data.editor, year: data.firstPublished || data.publishDate,
    role: data.role, subject, organization: data.organization, to: data.to, links: new Set(),
  };
}

// A shared neighbor is a two-link path through the garden. Among topic
// matches, a specific tool or author carries more weight than a genre.
export function weave(notes) {
  const topics = new Map();
  const neighbors = new Map();
  for (const note of notes) {
    for (const term of note.terms) {
      if (!topics.has(term)) topics.set(term, []);
      topics.get(term).push(note);
    }
    neighbors.set(note, new Set(notes.filter(n => n !== note && (note.links.has(n.url) || n.links.has(note.url)))));
  }
  return notes.map(note => {
    const direct = [...neighbors.get(note)];
    const outgoing = direct.filter(n => note.links.has(n.url));
    const incoming = direct.filter(n => n.links.has(note.url));
    const related = notes.filter(n => n !== note && !neighbors.get(note).has(n)).map(n => {
      const via = direct.find(other => neighbors.get(n).has(other));
      const shared = note.terms.filter(t => n.terms.includes(t));
      const score = shared.reduce((sum, t) => sum + 1 / topics.get(t).length, via ? 1 : 0);
      return { ...n, score,
        reason: via ? "via " + via.title : shared.join(", ") };
    }).filter(n => n.score).sort((a, b) => b.score - a.score).slice(0, 3);
    const connections = direct.map(n => n.url);
    return { ...note, outgoing, incoming, related, connections, topics: note.terms.filter(t => topics.get(t).length > 1) };
  });
}

// Resolve only public, unambiguous names. Both passes use Markdown tokens
// so that a code sample demonstrating [[syntax]] never becomes a backlink.
export function obsidian(md, notes) {
  function resolve(raw) {
    const [path, fragment] = raw.split("#");
    const name = md.normalizeLinkText(path).replace(/^\/?(?:public\/)?/, "")
      .replace(/^work\//, "projects/").replace(/^api\/books\//, "books/")
      .replace(/\.md$|\/$/, "");
    const matches = notes().filter(n => n.slug === name || n.url === "/" + name + "/");
    if (matches.length === 1) return matches[0].url + (fragment ? "#" + fragment : "");
  }

  md.inline.ruler.before("link", "wiki", (state, silent) => {
    const match = /^(!?)\[\[([^|\]\n]+)(?:\|([^\]\n]+))?\]\]/.exec(state.src.slice(state.pos));
    if (!match) return false;
    if (!silent) {
      const [, image, raw, alias] = match;
      const label = (alias || raw).trim();
      const url = resolve(raw.trim());
      if (image) {
        const token = state.push("image", "img", 0);
        token.attrSet("src", md.normalizeLink(raw.trim()));
        token.attrSet("alt", "");
        token.children = [{ type: "text", content: label }];
      } else {
        if (url) state.push("link_open", "a", 1).attrSet("href", url);
        state.push("text", "", 0).content = label;
        if (url) state.push("link_close", "a", -1);
      }
    }
    state.pos += match[0].length;
    return true;
  });

  // Obsidian info callouts are blockquotes with a marker on the first line.
  md.core.ruler.before("inline", "info-callout", ({ tokens }) => {
    tokens.forEach((open, i) => {
      if (open.type !== "blockquote_open" || tokens[i + 1]?.type !== "paragraph_open") return;
      const first = tokens[i + 2];
      if (!/^\[!info\](?:\s|$)/i.test(first.content)) return;
      const close = tokens.find((t, j) => j > i && t.level === open.level && t.type === "blockquote_close");
      open.tag = close.tag = "aside";
      open.attrSet("role", "note");
      first.content = first.content.replace(/^\[!info\][ \t]*/i, "") || "Info";
    });
  });

  md.core.ruler.after("inline", "vault", ({ tokens, env }) => {
    // The note template already supplies the page heading.
    if (env.kind) for (const block of tokens) if (block.tag === "h1") block.tag = "h2";
    for (const block of tokens) for (const token of block.children ?? []) {
      if (token.type === "image") {
        const src = asset(token.attrGet("src"));
        token.attrSet("src", src);
        if (env.note) env.note.thumbnail ??= src;
      }
      if (token.type === "link_open") {
        const url = resolve(token.attrGet("href"));
        if (url) {
          token.attrSet("href", url);
          env.note?.links.add(url.split("#")[0]);
        }
      }
    }
  });
}
