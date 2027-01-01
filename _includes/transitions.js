// Name only the snapshots needed for this navigation. A cached grid
// must be free to pair different cards after Back.
function pair(transition, url) {
  if (!transition) return
  function skip() {
    transition.ready.catch(() => {})
    transition.skipTransition()
  }
  if (!url || matchMedia("(prefers-reduced-motion: reduce)").matches) return skip()
  const path = new URL(url).pathname
  const note = document.querySelector(".h-entry")
  const item = document.querySelector(`.grid a[href="${CSS.escape(path)}"]`)?.closest("article")
  const page = note || item
  const kind = page?.dataset.kind
  const grid = document.querySelector(".grid")
  const filter = grid && (path === "/" || document.querySelector(`[data-category][href="${CSS.escape(path)}"]`))
  if (!filter && (!kind || (note && path !== "/" && path !== "/" + kind + "/"))) return skip()

  const named = []
  function name(element, id) {
    if (!element) return
    element.style.viewTransitionName = id
    named.push(element)
  }
  if (filter) {
    // Pair nearby cards by permalink. Distant rows fade with the page
    // instead of sweeping through the viewport on a long grid.
    const nearby = [...grid.querySelectorAll("article")].filter(card => {
      const { top, bottom } = card.getBoundingClientRect()
      return top < innerHeight * 1.5 && bottom > -innerHeight / 2
    })
    for (const card of nearby) name(card, "card-" + CSS.escape(card.querySelector("a").pathname))
    name(document.querySelector("body > header > :first-child"), "heading-" + CSS.escape(location.pathname))
    document.documentElement.dataset.gridChange = ""
  } else if (kind === "books") {
    name(page.querySelector(note ? ".cover" : "img"), "binding")
    if (note) name(note.querySelector(".title-page"), "inside")
  } else if (kind === "letters") {
    name(page.querySelector(note ? ".lead" : "a"), "envelope")
    if (note) name(note.querySelector(".e-content"), "paper")
  } else if (kind === "projects" && page.querySelector("img")) {
    name(page.querySelector("img"), "window")
  } else {
    name(page.querySelector(note ? "h1" : ".title"), "entry")
  }
  transition.finished.finally(() => {
    if (filter) delete document.documentElement.dataset.gridChange
    for (const element of named) element.style.removeProperty("view-transition-name")
  })
}
addEventListener("pageswap", event => pair(event.viewTransition, event.activation?.entry?.url))
addEventListener("pagereveal", event => pair(event.viewTransition, window.navigation?.activation?.from?.url))
