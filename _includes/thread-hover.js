// Test a wider stroke of the same curve without putting a hit target over
// the notes. A pointer can stop anywhere on the thread and still scroll.
export function threadHover(grid, edges, highlight) {
  const surface = document.body
  const endpoint = ".grid article, nav a[data-thread]"
  const pen = document.createElement("canvas").getContext("2d")
  const hint = document.body.appendChild(document.createElement("span"))
  hint.hidden = true
  hint.className = "thread-hint"
  let origin, routes = [], destination, timer, candidate, aimed

  function aim(edge) {
    if (aimed === edge) return
    aimed?.path.classList.remove("aimed")
    aimed = edge
    aimed?.path.classList.add("aimed")
    surface.style.cursor = edge ? "pointer" : ""
  }

  function hit(event, width, paths = routes) {
    if (!paths.length) return
    const { left, top } = grid.getBoundingClientRect()
    pen.lineWidth = width
    return paths.find(e => pen.isPointInStroke(e.curve, event.clientX - left, event.clientY - top))
  }

  function otherEnd(edge, event) {
    if (origin) return edge.card === origin ? edge.other : edge.card
    // On a faint thread there is no starting note. Jump to the farther end.
    const distance = card => {
      const box = card.getBoundingClientRect()
      return Math.hypot(box.x + box.width / 2 - event.clientX, box.y + box.height / 2 - event.clientY)
    }
    return distance(edge.card) > distance(edge.other) ? edge.card : edge.other
  }

  function clickable(event) {
    if (event.target.closest("a, input, button, dialog") || event.button > 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const paths = origin ? routes : edges
    return hit(event, 4, paths) || hit(event, origin ? 16 : 10, paths)
  }

  // Keep focus on the starting link until click, otherwise focusout
  // clears the very routes needed to follow a second thread.
  surface.addEventListener("mousedown", event => {
    if (clickable(event)) event.preventDefault()
  })
  surface.addEventListener("click", event => {
    const edge = clickable(event)
    if (!edge) return
    if (edge.other.hasAttribute("data-category")) {
      const url = new URL(edge.other.href)
      url.searchParams.set("from", edge.card.querySelector("a").pathname)
      // A topic can show some neighbors in a category and bundle only
      // the rest into the header thread. Land on that exact subset.
      const all = edge.card.dataset.links.split(" ").filter(link => link.startsWith(url.pathname))
      if (edge.urls.length < all.length) for (const target of edge.urls) url.searchParams.append("to", target)
      location.assign(url)
      return
    }
    const target = otherEnd(edge, event)
    const link = target.matches("a") ? target : target.querySelector("a")
    link.focus({ preventScroll: true })
    activate(target)
    target.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    })
  })

  function showDestination(event) {
    if (aimed?.names.length && event) {
      hint.textContent = aimed.names.join("\n")
      hint.hidden = false
      const y = event.clientY ?? innerHeight / 2
      hint.style.top = y < innerHeight / 2 ? y + 18 + "px" : "auto"
      hint.style.bottom = y < innerHeight / 2 ? "auto" : innerHeight - y + 18 + "px"
      return
    }
    if (!destination) return
    const { top, bottom } = destination.getBoundingClientRect()
    hint.hidden = bottom > 0 && top < innerHeight
    if (hint.hidden) return
    const above = bottom <= 0
    hint.style.top = above ? "8px" : "auto"
    hint.style.bottom = above ? "auto" : "8px"
    const title = (above ? "↑ " : "↓ ") + (destination.querySelector(".title")?.textContent.trim() || destination.firstChild.textContent.trim())
    if (hint.textContent !== title) hint.textContent = title
  }

  function activate(card) {
    clearTimeout(timer)
    aim()
    candidate = destination = undefined
    hint.hidden = true
    if (card === origin) return
    origin = card
    routes = highlight(card)
  }

  // Crossing a gap briefly shouldn't reset the whole grid.
  function hover(card) {
    if (candidate === card) return
    clearTimeout(timer)
    candidate = card
    if (card !== origin) {
      timer = setTimeout(() => activate(card ?? document.activeElement?.closest(endpoint)), card ? 110 : 170)
    }
  }

  surface.addEventListener("pointermove", event => {
    if (event.pointerType === "touch") return
    const card = event.target.closest(endpoint)
    const previous = aimed
    aim(clickable(event))
    if (previous !== aimed) {
      hint.hidden = true
      showDestination(event)
    }
    const edge = aimed || hit(event, 48)
    const target = edge && otherEnd(edge, event)
    if (target && (!origin || (card !== origin && card !== target))) {
      hover(origin)
      if (destination !== target) {
        destination = target
        showDestination(event)
      }
      return
    }
    if (!aimed && (!origin || card === origin)) {
      destination = undefined
      hint.hidden = true
    }
    hover(card)
  })
  surface.addEventListener("pointerleave", () => {
    aim()
    hint.hidden = true
    destination = undefined
    hover(null)
  })
  surface.addEventListener("focusin", event => activate(event.target.closest(endpoint)))
  surface.addEventListener("focusout", () => activate(null))
  window.addEventListener("scroll", () => {
    aim()
    hint.hidden = true
    showDestination()
  }, { passive: true })
  window.addEventListener("resize", showDestination)
}
