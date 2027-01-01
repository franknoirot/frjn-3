// Use the same links as hover. Branches meet in the margin, in the
// space below each row, so they never intercept taps on a note.
export function mount({ grid, svg, cards, links, highlight, title, jump, first }) {
  if (!cards.some(card => card.dataset.links)) return () => {}
  const ink = svg.appendChild(document.createElementNS(svg.namespaceURI, "path"))
  const strip = document.querySelector(".walk")
  const [trail, up, down, close, exits] = strip.children
  const steps = []
  let branches = [], radius
  grid.classList.add("margins")
  for (const [card, urls] of links) {
    if (!urls.length) continue
    const handle = card.appendChild(document.createElement("button"))
    handle.className = "knot"
    handle.textContent = urls.length
    handle.setAttribute("aria-label", "Follow threads from " + title(card) + " (" + handle.textContent + ")")
    handle.onclick = () => visit(card)
  }

  function draw() {
    if (!steps.length) return
    radius = grid.querySelector(".knot").offsetHeight / 2
    branches = cards.filter(c => c.matches(".linked, .origin")).map(card => ({
      card, x: card.offsetLeft + card.offsetWidth / 2, y: card.offsetTop + card.offsetHeight - radius,
    }))
    const top = branches[0].y, bottom = branches.at(-1).y
    ink.setAttribute("d", `M12 ${top} V${bottom} ` + branches.map(({x, y}) => `M12 ${y} H${x}`).join(" "))
    counts()
  }

  function counts() {
    if (!steps.length) return
    const top = -grid.getBoundingClientRect().top
    const bottom = top + strip.getBoundingClientRect().top
    const targets = branches.filter(b => b.card !== steps.at(-1))
    function arrow(button, items, direction) {
      button.hidden = !targets.length
      button.disabled = !items.length
      const label = direction + " " + items.length
      if (button.textContent !== label) button.textContent = label
      button.onclick = () => jump(items[0].card)
    }
    arrow(up, targets.filter(b => b.y < top + 20).reverse(), "↑")
    arrow(down, targets.filter(b => b.y > bottom - 20), "↓")
  }

  function visit(card) {
    const index = steps.indexOf(card)
    if (index >= 0) steps.length = index
    steps.push(card)
    const routes = highlight(card)
    strip.hidden = false
    trail.replaceChildren()
    for (const step of steps) {
      const button = trail.appendChild(document.createElement("button"))
      const image = step.querySelector("img")
      button.setAttribute("aria-label", title(step))
      if (step !== card && image) button.append(image.cloneNode())
      else button.textContent = title(step)
      button.onclick = () => { visit(step); jump(step) }
    }
    exits.replaceChildren()
    for (const edge of routes) if (edge.card === card && edge.href) {
      const link = exits.appendChild(document.createElement("a"))
      link.href = edge.href
      link.textContent = title(edge.other) + " " + edge.names.length
    }
    trail.scrollLeft = trail.scrollWidth
    draw()
  }

  function end() {
    steps.length = 0
    strip.hidden = true
    ink.removeAttribute("d")
    highlight(null)
  }
  close.onclick = end
  document.addEventListener("click", event => {
    if (!steps.length || event.target.closest("button, a, dialog, .walk")) return
    const box = grid.getBoundingClientRect()
    const branch = branches.find(b => Math.abs(event.clientY - box.top - b.y) < radius && event.clientX <= box.left + b.x)
    if (branch) visit(branch.card)
    else end()
  })
  window.addEventListener("scroll", counts, { passive: true })
  if (first) visit(first)
  return draw
}
