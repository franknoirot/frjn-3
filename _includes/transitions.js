// Pair the same entry across two views. Keep unrelated pages and distant
// cards in the page fade rather than moving them across the viewport.
function pair(transition, url, restoring = false) {
  if (!transition) return
  if (!url || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    transition.ready.catch(() => {})
    return transition.skipTransition()
  }
  const path = new URL(url).pathname
  const href = `[href="${CSS.escape(path)}"]`
  const grid = document.querySelector(".grid")
  const note = document.querySelector(".h-entry")
  const item = grid?.querySelector(href)?.closest("article")
  const kind = (note || item)?.dataset.kind
  const section = path === "/" || path.startsWith("/topics/") || document.querySelector("header [data-category]" + href)
  const parent = note && (path === "/" || path === "/" + kind + "/" || document.querySelector(".reading > .meta a" + href))
  const named = []
  function name(element, id) {
    if (!element) return
    element.style.viewTransitionName = id
    named.push(element)
  }
  function visible(element, margin = 0) {
    const { top, bottom } = element.getBoundingClientRect()
    return top < innerHeight + margin && bottom > -margin
  }

  // History can restore the grid scroll position after pagereveal.
  const sharedCard = item && (restoring || visible(item))
  const sharedLead = parent && visible(note.querySelector(".lead") || note)
  const root = document.documentElement
  if (scrollY > document.querySelector("header").offsetHeight) root.dataset.scrolled = ""
  if (grid && section) {
    const nearby = [...grid.querySelectorAll("article")].filter(card => visible(card, innerHeight / 2))
    for (const card of nearby) name(card, "card-" + CSS.escape(card.querySelector("a").pathname))
    root.dataset.motion = "grid"
  } else if (sharedCard || sharedLead) {
    const page = note || item
    root.dataset.motion = "entry"
    if (kind === "books" && page.querySelector("img")) {
      name(page.querySelector(note ? ".cover" : "img"), "binding")
      if (note) name(note.querySelector(".title-page"), "inside")
    } else if (kind === "letters") {
      name(page.querySelector(note ? ".lead" : "a"), "envelope")
      if (note) name(note.querySelector(".e-content"), "paper")
    } else if (kind === "projects" && page.querySelector("img")) {
      name(page.querySelector("img"), "window")
    } else if (kind === "pages") {
      name(page.querySelector("img"), "portrait")
    } else {
      name(page.querySelector(note ? "h1" : ".title"), "entry")
      if (kind === "now") name(page.querySelector("time"), "date")
    }
  } else root.dataset.motion = "read"

  // A cached grid must be free to pair different cards after Back.
  transition.finished.finally(() => {
    delete root.dataset.motion
    delete root.dataset.scrolled
    for (const element of named) element.style.removeProperty("view-transition-name")
  })
}
addEventListener("pageswap", event => pair(event.viewTransition, event.activation?.entry?.url))
addEventListener("pagereveal", event => {
  const activation = window.navigation?.activation
  pair(event.viewTransition, activation?.from?.url, activation?.navigationType === "traverse")
})
