// Test a wider stroke of the same curve without putting a hit target over
// the notes. A pointer can stop anywhere on the thread and still scroll.
export function threadHover(grid, edges, highlight) {
  const pen = document.createElement("canvas").getContext("2d")
  const hint = document.body.appendChild(document.createElement("span"))
  hint.hidden = true
  hint.style.cssText = "position:fixed;pointer-events:none;inset-inline:0;margin:auto;width:fit-content;background:Canvas;color:CanvasText;padding:.4em;border:1px solid"
  let origin, routes = [], destination, timer, candidate

  function showDestination() {
    if (!destination) return
    const { top, bottom } = destination.getBoundingClientRect()
    hint.hidden = bottom > 0 && top < innerHeight
    if (hint.hidden) return
    const above = bottom <= 0
    hint.style.top = above ? "8px" : "auto"
    hint.style.bottom = above ? "auto" : "8px"
    const title = (above ? "↑ " : "↓ ") + destination.querySelector("a").textContent.trim()
    if (hint.textContent !== title) hint.textContent = title
  }

  function activate(card) {
    clearTimeout(timer)
    candidate = destination = undefined
    hint.hidden = true
    if (card === origin) return
    origin = card
    routes = edges.filter(e => e.card === card || e.other === card)
    highlight(card)
  }

  // Crossing a gap briefly shouldn't reset the whole grid.
  function hover(card) {
    if (candidate === card) return
    clearTimeout(timer)
    candidate = card
    if (card !== origin) {
      timer = setTimeout(() => activate(card ?? grid.querySelector("article:focus-within")), card ? 110 : 170)
    }
  }

  grid.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return
    const card = event.target.closest("article")
    if (origin && card !== origin && routes.length) {
      const { left, top } = grid.getBoundingClientRect()
      // Prefer a close match where paths diverge, then allow for drift.
      for (const width of [12, 48]) {
        pen.lineWidth = width
        const edge = routes.find(e => pen.isPointInStroke(e.curve, event.clientX - left, event.clientY - top))
        if (!edge) continue
        const target = edge.card === origin ? edge.other : edge.card
        if (card === target) break
        hover(origin)
        if (destination !== target) {
          destination = target
          showDestination()
        }
        return
      }
    }
    if (card === origin) {
      destination = undefined
      hint.hidden = true
    }
    hover(card)
  })
  grid.addEventListener("pointerleave", () => hover(null))
  grid.addEventListener("focusin", event => activate(event.target.closest("article")))
  grid.addEventListener("focusout", () => activate(null))
  window.addEventListener("scroll", showDestination, { passive: true })
  window.addEventListener("resize", showDestination)
}
