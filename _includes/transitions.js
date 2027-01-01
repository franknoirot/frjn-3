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
  const note = item ? null : document.querySelector(".h-entry")
  const kind = note?.dataset.kind
  if (kind === "pages") note.querySelector("img")?.setAttribute("data-part", "portrait")
  const section = path === "/" || path.startsWith("/topics/") || document.querySelector("header [data-category]" + href)
  const parent = note && ((!cardSide && selected?.path === location.pathname) ||
    path === "/" || path === "/" + kind + "/" || document.querySelector(".reading > .meta a" + href))
  function visible(element, margin = 0) {
    const { top, bottom } = element.getBoundingClientRect()
    return top < innerHeight + margin && bottom > -margin
  }

  // History can restore the grid scroll position after pagereveal.
  const sharedCard = item && (restoring || visible(item))
  const sharedLead = parent && visible(note.querySelector(".lead") || note)
  const root = document.documentElement
  if (scrollY > document.querySelector("header").offsetHeight) root.dataset.scrolled = ""
  let paired = []
  if (grid && section) {
    paired = [...grid.querySelectorAll("[data-card]")].filter(c => visible(c, innerHeight / 2))
    for (const card of paired) card.style.viewTransitionName = card.dataset.card
    root.dataset.motion = "grid"
  } else if (sharedCard || sharedLead) {
    paired = (item || note).querySelectorAll("[data-part]")
    for (const part of paired) part.style.viewTransitionName = part.dataset.part
    root.dataset.motion = item ? "card" : "entry"
  } else root.dataset.motion = "read"

  // A cached grid must be free to pair different cards after Back.
  transition.finished.finally(() => {
    delete root.dataset.motion
    delete root.dataset.scrolled
    for (const element of paired) element.style.removeProperty("view-transition-name")
  })
}
addEventListener("pageswap", event => pair(event.viewTransition, event.activation, true))
addEventListener("pagereveal", event => pair(event.viewTransition, window.navigation?.activation, false))
