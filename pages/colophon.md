---
title: About this site
prose: true
description: Colophon is such a fun but useless term
layout: layouts/base.njk
---

# Colophon (about this site)

## Content

I mostly write my posts in [Obsidian](https://obsidian.md). I respect what they're trying to build over there so I pay for Obsidian Sync. Some of the content is written in my code editor of choice, [neovim](https://neovim.io) running [LazyVim](https://www.lazyvim.org/) at time of writing.

## Design

The front page puts all the public notes in one grid. A book shows its cover, a project shows its screenshot, and other notes use the first image in the text when there is one. Hover over a note or tab to its link to see what it points to and what points back. Click a line to follow it across the grid, or click the title to read the note.

The book covers and envelopes open with cross-document [View Transitions](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API). The browser skips the animation when reduced motion is on.

## Tech

The site is built with the [Eleventy](https://www.11ty.dev) static site generator. I use [Netlify](https://www.netlify.com) to host the site and [GitHub](https://github.com) to store the source code. My content is stored in a private repo and vendored in as a Git submodule, and I wrote an adapter plugin between Obsidian and Eleventy.

Follow a link to [the post about the first 954 lines](/posts/925-lines-of-code/), for example. The backlinks at the bottom show which notes point to it. The [topic index](/topics/) picks up other connections from the notes’ tags, authors, and tools.

[OpenAI Codex](https://openai.com/codex/) helped build the grid, the threads, and the transitions between pages. The trick to following a thread with a mouse is to give it a little more room than you can see. That idea came from [Hakim El Hattab’s demo of SVG hit areas](https://twitter.com/hakimel/status/1132932935399673857).

The [search page](/search/) is a long list of links. A little JavaScript lets you filter the list and open it from any page with ⌘K or Ctrl K.

## History

These are the past versions of this site from oldest to newest:

1. [https://franknoirot.github.io/](https://franknoirot.github.io/)
2. [https://v2.franknoirot.co/](https://v2.franknoirot.co/)
3. [https://franknoirot-v3.netlify.app/](https://franknoirot-v3.netlify.app/)
