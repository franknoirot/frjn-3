export const split = value => [value].flat().filter(Boolean).flatMap(text => text.split(/,\s*/));

function asset(src) {
  if (!src || /^([a-z]+:|\/)/i.test(src)) return src;
  return "/assets/" + src.replace(/^_assets\//, "");
}

/** @param {import("./contract.ts").Kind} type @param {import("./contract.ts").Source} source */
export function entry(type, { slug, data, aliases = [], links = [] }) {
  const kind = type.id;
  const fields = type.describe?.(data, slug);
  const terms = [...(fields?.terms ?? []), ...split(data.tags)].flat().filter(Boolean)
    .map(s => s.trim().toLowerCase()).filter(t => t && !["book", "post"].includes(t));
  const created = fields?.created || data.created;
  return {
    ...fields, kind, slug, aliases: [...aliases], url: "/" + (type.standalone ? "" : kind + "/") + slug + "/",
    label: type.singular || type.label, standard: type.standard,
    title: data.title || fields?.title || slug, created, date: data.updated || created || data.date,
    terms: [...new Set(terms)], stage: data.growthStage, description: data.description,
    thumbnail: asset(data.thumbnail || fields?.thumbnail || data.image), links: new Set(links),
    textContent: "",
  };
}

// A shared neighbor is a two-link path through the garden. Among topic
// matches, a specific tool or author carries more weight than a genre.
export function weave(notes, origin = "") {
  // A remote permalink can identify a local card without rewriting the article link.
  const paths = new Map();
  for (const note of notes) for (const key of [note.url, ...note.aliases]) {
    if (paths.has(key)) throw Error("Duplicate garden address: " + key);
    paths.set(key, note.url);
  }
  function target(link) {
    if (origin && link.startsWith(origin + "/")) {
      const path = link.slice(origin.length).split(/[?#]/)[0];
      return paths.get(path.replace(/\/?$/, "/"));
    }
    return paths.get(link) ?? paths.get(link.split(/[?#]/)[0].replace(/\/$/, ""));
  }
  const targets = new Map(notes.map(n => [n, new Set([...n.links].map(target))]));
  const pointsTo = (from, to) => targets.get(from).has(to.url);
  const topics = new Map();
  const neighbors = new Map();
  for (const note of notes) {
    for (const term of note.terms) {
      if (!topics.has(term)) topics.set(term, []);
      topics.get(term).push(note);
    }
    neighbors.set(note, new Set(notes.filter(n => n !== note && (pointsTo(note, n) || pointsTo(n, note)))));
  }
  return notes.map(note => {
    const direct = [...neighbors.get(note)];
    const outgoing = direct.filter(n => pointsTo(note, n));
    const incoming = direct.filter(n => pointsTo(n, note));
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

// Resolve only public, unambiguous names. Use Markdown tokens
// so that a code sample demonstrating [[syntax]] never becomes a backlink.
export function obsidian(md) {
  function resolve(raw, notes) {
    const [path, fragment] = raw.split("#");
    const name = md.normalizeLinkText(path).replace(/^\/?(?:public\/)?/, "")
      .replace(/^work\//, "projects/").replace(/^api\/books\//, "books/")
      .replace(/\.md$|\/$/, "");
    const matches = notes.filter(n => n.slug === name || n.url === "/" + name + "/");
    if (matches.length === 1) return matches[0].url + (fragment ? "#" + fragment : "");
  }

  md.inline.ruler.before("link", "wiki", (state, silent) => {
    const match = /^(!?)\[\[([^|\]\n]+)(?:\|([^\]\n]+))?\]\]/.exec(state.src.slice(state.pos));
    if (!match) return false;
    if (!silent) {
      const [, image, raw, alias] = match;
      const label = (alias || raw).trim();
      const url = resolve(raw.trim(), state.env.notes);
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
        const href = token.attrGet("href");
        const url = resolve(href, env.notes);
        if (url) {
          token.attrSet("href", url);
          env.note?.links.add(url.split("#")[0]);
        } else env.note?.links.add(href);
      }
    }
  });
}
