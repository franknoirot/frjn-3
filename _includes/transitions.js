// Only the selected entry gets a separate snapshot. Remove temporary
// names so a cached grid can open another entry after Back.
function pair(transition, url) {
  if (!transition) return
  // Navigating between filters intentionally skips the entry animation.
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
  if (!kind || (note && path !== "/" && path !== "/" + kind + "/")) return skip()

  const named = []
  function name(element, id) {
    if (!element) return
    element.style.viewTransitionName = id
    named.push(element)
  }
  if (kind === "books") {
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
    for (const element of named) element.style.removeProperty("view-transition-name")
  })
}
addEventListener("pageswap", event => pair(event.viewTransition, event.activation?.entry?.url))
addEventListener("pagereveal", event => pair(event.viewTransition, window.navigation?.activation?.from?.url))
