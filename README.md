# Frank Noirot’s digital garden

[franknoirot.co](https://franknoirot.co) is a static site made from public
[Obsidian](https://obsidian.md/) notes. [Plankton](https://github.com/zoodotdev/plankton)
assembles its content types and renderers at build time. The browser gets HTML,
CSS and a few small scripts.

## Running the project

Use Node 24 and pnpm 10. Run `pnpm install --frozen-lockfile` and `pnpm start`.
The server rebuilds on edits. Refresh the page to see them. For phone testing
on a trusted network, use `pnpm start --host=0.0.0.0 --port=8173`.
Run `pnpm build` to generate `_site/`, `pnpm check` to check the TypeScript
contracts, and `pnpm test` to exercise the build and garden rules.

The unpublished Plankton client in `vendor/` includes its MIT license. To
reproduce it, check out [a041767](https://github.com/zoodotdev/plankton/tree/a041767e3620f2fc4a95019e2b0014d634e8d2c2/libraries/typescript),
install its dependencies and run `npm pack` from `libraries/typescript`.

## Publishing from Obsidian

Garden publish copies reviewed files from Obsidian directly to this repository.
Only the files in this repository are needed for a build. The private vault and
its history stay separate. Markdown source and assets here are public.

The build reads Markdown in registered folders under `public/` and copies
`public/_assets/` to `/assets/`. Keep private material outside that tree.
The build never writes layouts or data files into the vault. Website-only pages
live in `pages/`. The vault stays portable.

## Adding a content type

[build.ts](build.ts) mounts extensions in a fresh Plankton registry.
[The site contract](contract.ts) defines three facets. Kinds load content,
executors render it, and outputs contribute files and discovery links.
[Markdown](markdown.ts) owns its own token transforms. Other renderers only
need an ID, a source suffix and an execute function.

To add a Markdown type, copy [the Posts extension](extensions/posts)
to `extensions/walks/`. Set the ID to `walks` in `index.ts`, register it in
[kinds.ts](kinds.ts) and put notes in `public/walks/`. Each type has a
`view.njk` with `card(n)` and `article()` macros and a `style.css` bundled
into the shared stylesheet. [The article macro](_includes/components/article.njk)
handles the heading, body and shared transition markup. Use `describe` for
topic terms, `standalone` for root pages and `excerpt` for opening previews.

A different source can contribute an async `load(signal)` and a renderer for
its own suffix. Supply external permalinks or AT URIs in `aliases` and outbound
addresses in `links`. The graph resolves aliases and absolute site links while
the article keeps its original URLs. [build.test.js](build.test.js) exercises
the feed with offline fixtures. Treat external text as
untrusted and escape it in its renderer. Only authored Markdown allows raw HTML.

Markdown links and Obsidian links such as `[[analogia|Analogia]]` share a resolver.
Use a folder path when two notes have the same filename. Unresolved wiki links
render as text. The build uses the same Markdown tokens for backlinks and skips
code samples. Common ground favors shared neighbors and specific terms.

## Styling a schema

[The base stylesheet](_includes/styles/base.css) declares cascade order once.
For normal declarations, interactions and transitions take priority over schema
styles, which take priority over shared components. Keep framework rules in
named layers. Unlayered rules would override them.

[The build](render.js) wraps each registered type’s `style.css` in its own
`schemas.<id>` layer and an `@scope` rooted at its cards, articles and embeds.
Write `.summary` for card contents, `.lead` for the article header and `:scope`
for the root itself. Use `@container note` to respond to the card width.
A nested article or `.embed` ends the parent scope. Give an embed
`data-kind="<id>"` to start its own. Rules targeting a parent grid or a
document transition belong in the framework. Browsers without `@scope` keep
the shared grid, reading and interaction styles.

## Bluesky archive

[The Bluesky extension](extensions/bluesky/feed.js) follows the public author feed by DID on
each production build. It includes original top-level posts and quote posts,
skipping replies, reposts and labelled posts. The grid lives at `/bluesky/`
and each post at `/bluesky/<record-key>/`. No account credentials are needed.
Bluesky activity alone does not trigger a deploy. New posts, edits and
deletions appear on the next successful rebuild.

Cards use an excerpt or the photo description. Individual pages render
rich-text facets, linked images, quotes and video posters. Images are served
by Bluesky. The conversation link opens the original. Website URLs,
Standard.site document references, Bluesky permalinks and AT URIs all
participate in threads. Bluesky entries stay out of `standard.json`.

Local builds reuse `.bluesky-cache.json` for five minutes and fall back to it
when offline. Delete it to force a refresh. CI and Netlify fetch every page
and fail on a feed request error to keep the last successful site intact.

## Bluesky in Obsidian

Paste a public Bluesky post URL on its own line, or link a phrase in a paragraph
with `[these words](https://bsky.app/profile/franknoirot.co/post/3n5lxbnrqx22c)`.
The build adds a linked card with the author, text, date and any photos. Readers
load photos from Bluesky's CDN. No embed script runs. If the post is unavailable
or labelled, the link stays. Cards refresh on the next build.
The [Bluesky extension](extensions/bluesky/index.ts) groups the archive
and Markdown embeds. Remove `bluesky` from [build.ts](build.ts) to drop
both, including the network requests, category, profile link and styles.
Authored links remain in the notes.

## Standard.site

[The publishing extension](extensions/standard/index.ts) captures author text
before embeds, then adds document aliases before the graph is woven. Removing
`standard` from [build.ts](build.ts) drops the records, discovery links and proof.
The deploy hook skips publishing when the live proof returns 404.

Posts and Now entries share one [Standard.site publication](https://standard.site/docs/introduction/).
The build writes the publication proof, document links and a full-text manifest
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

Posts and Now include article text from Markdown, before layout
and external embeds. Day-only dates use noon UTC for display. Original keys
still use the unshifted date. The publication icon references the existing
Bluesky avatar blob in the same repository and stays fixed until changed here.
