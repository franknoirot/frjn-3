// Remember the exact summary on its history entry. A note can appear in
// both directions, and an inline link to it should still use the page fade.
addEventListener("click", event => {
  if (!window.navigation?.currentEntry || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = event.target.closest("a")
  if (!link) return
  const state = navigation.currentEntry.getState() || {}
  if (link.closest(".connections")) {
    state.connection = { path: link.pathname, index: [...document.querySelectorAll(".connections a")].indexOf(link) }
  } else if (state.connection) delete state.connection
  else return
  navigation.updateCurrentEntry({ state })
})

// Pair the same entry across two views. Keep unrelated pages and distant
// cards in the page fade rather than moving them across the viewport.
function pair(transition, activation, leaving) {
  if (!transition) return
  const other = leaving ? activation?.entry : activation?.from
  const url = other?.url
  const restoring = !leaving && activation?.navigationType === "traverse"
  if (!url || !window.navigation?.currentEntry || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    transition.ready.catch(() => {})
    return transition.skipTransition()
  }
  const path = new URL(url).pathname
  const href = `[href="${CSS.escape(path)}"]`
  const grid = document.querySelector("main > .grid")
  const back = activation.navigationType === "traverse" && activation.entry.index < activation.from.index
  const cardSide = leaving !== back
  const selected = (cardSide ? navigation.currentEntry : other).getState()?.connection
  const linked = cardSide && selected?.path === path && document.querySelectorAll(".connections a")[selected.index]
  const item = (linked || grid?.querySelector(href))?.closest("article")
  const note = !item && document.querySelector(".h-entry")
  const kind = (item || note)?.dataset.kind
  const section = path === "/" || path.startsWith("/topics/") || document.querySelector("header [data-category]" + href)
  const parent = note && ((!cardSide && selected?.path === location.pathname) ||
    path === "/" || path === "/" + kind + "/" || document.querySelector(".reading > .meta a" + href))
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
    root.dataset.motion = item ? "card" : "entry"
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
addEventListener("pageswap", event => pair(event.viewTransition, event.activation, true))
addEventListener("pagereveal", event => pair(event.viewTransition, window.navigation?.activation, false))
