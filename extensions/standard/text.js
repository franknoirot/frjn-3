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
