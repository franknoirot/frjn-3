# Frank Noirot’s digital garden

This is how my website, [franknoirot.co](https://franknoirot.co), is built. It's a static site generated with [11ty](https://11ty.dev), and the content is sourced from my notes in [Obsidian](https://obsidian.md/). This template bends over backwards to make sure that there is _absolutely no website-related content_ in the Obsidian vault. This is to ensure that the content is as portable as possible, and can be used in other contexts if needed, and to keep the editing experience in Obsidian as native as possible.

## Running the project

Run `pnpm install` and `pnpm start`.
Use `pnpm build` to generate `_site/`, `pnpm test` for the garden rules, and
`pnpm linecount` to count the tracked source.

## Publishing from Obsidian

Garden publish copies reviewed files from Obsidian directly to this repository.
Only the files in this repository are needed for a build. The private vault and
its history stay separate. Markdown source and assets here are public.

Eleventy reads Markdown in registered folders under `public/` and copies
`public/_assets/` to `/assets/`. Keep private material outside that tree.
The build never writes layouts or data files into the vault. Website-only pages
live in `pages/`. The vault stays portable.

## Adding a content type

The registry in [garden.js](garden.js) borrows [Plankton’s](https://github.com/zoodotdev/plankton)
idea of features contributing to a common result. Eleventy assembles it once per build.

For example, add `walks: { label: "Walks", terms: d => [d.neighborhood] }` to
`schemas` and put Markdown in `public/walks/`. That adds an archive,
navigation, search entries, topics, and connections. Add custom markup in
`_includes/layouts/note.njk` only if needed. Use `standalone: true` for root-level
pages without an archive.

Markdown links and Obsidian links such as `[[analogia|Analogia]]` share a resolver.
Use a folder path when two notes have the same filename. Unresolved wiki links
render as text. The build uses the same Markdown tokens for backlinks and skips
code samples. Common ground favors shared neighbors and specific terms.

## Bluesky in Obsidian

Paste a public Bluesky post URL on its own line, or link a phrase in a paragraph
with `[these words](https://bsky.app/profile/franknoirot.co/post/3n5lxbnrqx22c)`.
The build adds a linked card with the author, text, date and any photos. Readers
load photos from Bluesky's CDN. No embed script runs. If the post is unavailable
or labelled, the link stays. Cards refresh on the next build.

## Standard.site

Posts and Now entries share one [Standard.site publication](https://standard.site/docs/introduction/).
Eleventy writes the publication proof, document links and a full-text manifest
at `/standard.json`. The publication date and path determine each record key.
Keep both stable. A rename or date correction needs manual reconciliation.

A Netlify deploy-success function reconciles the canonical live manifest on
production main. Previews skip it. Keep a dedicated Bluesky app password in
`STANDARD_APP_PASSWORD` for production only. Prefer Functions scope when
available. Production build code can also read all-scope variables. Never
commit that password or include it in the generated site. Check the
`deploy-succeeded` function log if a metadata change is missing.

For a manual check after a build, run `pnpm standard` to compare metadata with the public AT Protocol
repository. To retry after deployment, use `pnpm standard --publish` with [goat](https://github.com/bluesky-social/goat)
signed in as franknoirot.co. It checks the live manifest and publication proof
first, then creates or updates changed records in one batch. It never deletes records.

Posts and Now include article text from the first Markdown pass, before layout
and external embeds. Day-only dates use noon UTC for display. Original keys
still use the unshifted date. The publication icon references the existing
Bluesky avatar blob in the same repository and stays fixed until changed here.
