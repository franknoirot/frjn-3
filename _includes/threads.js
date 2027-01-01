const svg = document.querySelector(".threads")
const grid = svg.parentElement
const cards = [...grid.querySelectorAll("article")]
const byUrl = new Map(cards.map(card => [card.querySelector("a").getAttribute("href"), card]))
const neighbors = new Map()
const edges = []

// Both endpoints know the connection. Only the later one draws it.
for (const card of cards) {
  const linked = card.dataset.links.split(" ").map(url => byUrl.get(url)).filter(Boolean)
  for (const other of linked) {
    if (!neighbors.has(other)) continue
    const path = document.createElementNS(svg.namespaceURI, "path")
    svg.append(path)
    edges.push({ card, other, path })
  }
  neighbors.set(card, linked)
}

function draw() {
  const curves = edges.map(({ card, other }) => {
    const x = other.offsetLeft + other.offsetWidth / 2
    const y = other.offsetTop + other.offsetHeight
    const u = card.offsetLeft + card.offsetWidth / 2
    const v = card.offsetTop
    if (other.offsetTop === v) {
      const start = x + other.offsetWidth / 2
      const end = u - card.offsetWidth / 2
      const depth = Math.min((end - start) / 4, 48)
      return `M${start} ${v + 20} Q${(start + end) / 2} ${v + depth + 20} ${end} ${v + 20}`
    }
    const mid = (y + v) / 2
    const bend = x === u ? Math.min((v - y) / 8, 90) : 0
    return `M${x} ${y} C${x + bend} ${mid} ${u + bend} ${mid} ${u} ${v}`
  })
  edges.forEach(({ path }, i) => path.setAttribute("d", curves[i]))
}

let active, pending
function highlight(card) {
  clearTimeout(pending)
  if (active === card) return
  active = card
  const linked = neighbors.get(card) || []
  grid.classList.toggle("following", !!card)
  grid.classList.toggle("isolated", !!card && !linked.length)
  for (const item of cards) {
    item.classList.toggle("origin", item === card)
    item.classList.toggle("linked", linked.includes(item))
  }
  for (const edge of edges) {
    edge.path.classList.toggle("linked", edge.card === card || edge.other === card)
  }
}

// Give the pointer time to cross a gutter without lighting up the entire
// grid. Keyboard focus takes effect immediately and cancels pending hover.
function hover(card) {
  clearTimeout(pending)
  pending = setTimeout(() => highlight(card ?? grid.querySelector("article:focus-within")), card ? 110 : 170)
}

for (const card of cards) {
  card.onpointerenter = event => {
    if (event.pointerType !== "touch") hover(card)
  }
  card.onpointerleave = event => {
    if (event.pointerType !== "touch") hover(null)
  }
  card.addEventListener("focusin", () => highlight(card))
  card.addEventListener("focusout", () => highlight(null))
}

draw()
if (window.ResizeObserver) {
  const observer = new ResizeObserver(draw)
  observer.observe(grid)
  for (const card of cards) observer.observe(card)
} else window.addEventListener("resize", draw)
