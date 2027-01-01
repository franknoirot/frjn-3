import { compile } from "html-to-text";

// Convert the article before layout and embed expansion. Keep the author's
// link labels, image descriptions and code, without adding URLs or filenames.
export const articleText = compile({
  wordwrap: false,
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "a.footnote-backref", format: "skip" },
    { selector: "hr", format: "skip" },
    { selector: "img", format: "alt" },
    ...["h1", "h2", "h3", "h4", "h5", "h6"].map(selector => ({
      selector, options: { uppercase: false, leadingLineBreaks: 2 },
    })),
  ],
  formatters: {
    alt({ attribs: { alt, src } }, walk, builder) {
      if (alt && !src?.endsWith("/" + alt)) builder.addInline(alt);
    },
  },
});

// Use the first prose paragraph, even when a heading or photo comes first.
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
export function previewDescription(description, tokens) {
  if (description?.trim()) return description;
  for (const [i, token] of tokens.entries()) {
    if (token.type !== "paragraph_open" || token.level !== 0) continue;
    const paragraph = tokens[i + 1].children.map(t => {
      if (t.type === "text" || t.type === "code_inline") return t.content;
      return t.type === "softbreak" || t.type === "hardbreak" ? " " : "";
    }).join("").replace(/\s+/g, " ").trim();
    if (!paragraph) continue;
    let excerpt = "";
    for (const { segment } of sentences.segment(paragraph)) {
      if ((excerpt + segment).trimEnd().length > 225 || (excerpt && segment.trimEnd().endsWith(":"))) break;
      excerpt += segment;
    }
    return excerpt.trim() || paragraph.slice(0, 224).replace(/[,;:]?\s+\S*$/, "") + "…";
  }
}
